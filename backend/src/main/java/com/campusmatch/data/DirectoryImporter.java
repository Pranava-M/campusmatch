package com.campusmatch.data;

import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * Loads the official list of AICTE-approved institutes (about 13,000 across India) from AICTE's public
 * dashboard, tagged with the programmes each is approved for. These institutes publish no NIRF placement
 * figures, so they are listed on maps, in search and in the explorer, but never scored. Each is placed at
 * its district (looked up in a GeoNames place list), not at the exact campus. Runs once in the background
 * on first start; admins can run it again.
 */
@Component
public class DirectoryImporter {
    public static final String CODE_PREFIX = "AICTE-";
    private static final Logger log = LoggerFactory.getLogger(DirectoryImporter.class);

    private static final String URL = "https://facilities.aicte-india.org/dashboard/pages/php/approvedinstituteserver.php"
            + "?method=fetchdata&year=%s&program=%s&level=1&institutiontype=1&Women=1&Minority=1&state=%s&course=1";
    private static final String YEAR = "2025-2026";
    private static final List<String> PROGRAMS = List.of(
            "Engineering and Technology", "Management", "Computer Applications", "MCA", "Pharmacy",
            "Architecture", "Architecture and Town Planning", "Town Planning", "Planning",
            "Hotel Management and Catering", "Applied Arts and Crafts");
    private static final List<String> STATES = List.of(
            "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
            "Chhattisgarh", "Dadra and Nagar Haveli", "Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
            "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh",
            "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab",
            "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal");

    public record Status(String state, long listed, String message) { }

    private record Place(String state, double lat, double lng, long population) { }

    private record Entry(String code, String name, String address, String district, String state, String type,
                         Set<String> programs) { }

    private final CollegeRepository colleges;
    private final ObjectMapper json;
    private final boolean autoImport;
    private final AtomicReference<Status> status = new AtomicReference<>(new Status("idle", 0, null));

    public DirectoryImporter(CollegeRepository colleges, ObjectMapper json,
                             @Value("${campusmatch.directory.auto-import:true}") boolean autoImport) {
        this.colleges = colleges;
        this.json = json;
        this.autoImport = autoImport;
    }

    public Status status() {
        Status s = status.get();
        return new Status(s.state(), colleges.countByCodeStartingWith(CODE_PREFIX), s.message());
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStart() {
        if (autoImport && colleges.countByCodeStartingWith(CODE_PREFIX) == 0) start();
    }

    /** Starts an import in the background unless one is running. */
    public synchronized boolean start() {
        if ("running".equals(status.get().state())) return false;
        status.set(new Status("running", 0, "Fetching the AICTE list of approved institutes"));
        Thread t = new Thread(this::run, "directory-import");
        t.setDaemon(true);
        t.start();
        return true;
    }

    private void run() {
        try {
            Map<String, List<Place>> places = loadPlaces();
            Map<String, double[]> hq = loadDistrictHeadquarters();
            Set<String> withData = new HashSet<>();
            for (College c : colleges.findAll()) {
                if (!c.getCode().startsWith(CODE_PREFIX)) withData.add(normal(c.getName()) + "|" + c.getState());
            }
            HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();
            List<String> failed = new ArrayList<>();
            int saved = 0;
            for (int i = 0; i < STATES.size(); i++) {
                String state = STATES.get(i);
                status.set(new Status("running", 0, "Fetching " + state + " (" + (i + 1) + " of " + STATES.size() + ")"));
                Map<String, Entry> entries = new LinkedHashMap<>();
                boolean ok = false;
                for (String program : PROGRAMS) {
                    JsonNode rows = fetch(http, program, state);
                    if (rows == null) continue;
                    ok = true;
                    for (JsonNode r : rows) {
                        String perm = r.path(7).asText("");
                        if (perm.isBlank()) perm = r.path(0).asText("");
                        if (perm.isBlank()) continue;
                        String id = perm;
                        Entry e = entries.computeIfAbsent(id, k -> new Entry(CODE_PREFIX + clip(k, 14),
                                tidy(r.path(1).asText("")), r.path(2).asText(""), r.path(3).asText(""), state,
                                r.path(4).asText(""), new LinkedHashSet<>()));
                        e.programs().add(program.equals("MCA") ? "Computer Applications" : program);
                    }
                }
                if (!ok) { failed.add(state); continue; }
                saved += store(entries.values(), places, hq, withData);
            }
            String msg = "Listed " + saved + " AICTE-approved institutes"
                    + (failed.isEmpty() ? "" : "; could not reach AICTE for " + String.join(", ", failed));
            status.set(new Status(failed.isEmpty() ? "done" : "partial", 0, msg));
            log.info("College directory: {}", msg);
        } catch (Exception e) {
            status.set(new Status("failed", 0, String.valueOf(e.getMessage())));
            log.warn("College directory import failed", e);
        }
    }

    private JsonNode fetch(HttpClient http, String program, String state) {
        String url = URL.formatted(YEAR, enc(program), enc(state + " "));
        for (int attempt = 0; attempt < 3; attempt++) {
            try {
                HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(90))
                        .header("User-Agent", "Mozilla/5.0 CampusMatch/1.0").GET().build();
                HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
                String body = res.body() == null ? "" : res.body().trim();
                if (res.statusCode() == 200 && body.startsWith("[")) return json.readTree(body);
                if (res.statusCode() == 200 && (body.isEmpty() || body.equals("null"))) return json.createArrayNode();
            } catch (Exception e) {
                log.debug("AICTE {} / {}: {}", state, program, e.getMessage());
            }
            sleep(3000L * (attempt + 1));
        }
        return null;
    }

    private int store(Iterable<Entry> entries, Map<String, List<Place>> places, Map<String, double[]> hq,
                      Set<String> withData) {
        Map<String, Integer> perDistrict = new HashMap<>();
        List<College> batch = new ArrayList<>();
        int n = 0;
        for (Entry e : entries) {
            if (e.name().isBlank() || withData.contains(normal(e.name()) + "|" + e.state())) continue;
            double[] at = locate(e, places, hq);
            if (at == null) continue;
            // Several institutes in one district: spread their pins so each can be clicked
            int k = perDistrict.merge(e.state() + e.district(), 1, Integer::sum) - 1;
            double lat = at[0];
            double lng = at[1];
            if (k > 0) {
                double ang = k * 2.399963;
                double r = 0.012 * Math.sqrt(k);
                lat += r * Math.cos(ang);
                lng += r * Math.sin(ang);
            }
            String city = title(e.district());
            String note = "Listed from the AICTE list of approved institutes (" + YEAR + "). It publishes no NIRF "
                    + "placement figures, so it is not scored. Map position is its district, not the exact campus.";
            College c = colleges.findByCode(e.code()).orElse(null);
            if (c == null) {
                c = new College(e.code(), clip(e.name(), 250), city, e.state(), round(lat), round(lng), null, null,
                        null, clip(e.type(), 60), null, note);
            } else {
                c.update(clip(e.name(), 250), city, e.state(), round(lat), round(lng), null, null, null,
                        clip(e.type(), 60), null, note);
            }
            c.setPrograms(clip(String.join("; ", e.programs()), 300));
            batch.add(c);
            n++;
            if (batch.size() >= 500) {
                colleges.saveAll(batch);
                batch.clear();
            }
        }
        colleges.saveAll(batch);
        return n;
    }

    /** The district's coordinates, else its headquarters, else the largest place named in the address. */
    private static double[] locate(Entry e, Map<String, List<Place>> places, Map<String, double[]> hq) {
        String state = e.state();
        double[] hit = lookup(places, e.district(), state);
        if (hit != null) return hit;
        hit = hq.get(e.district().trim().toUpperCase(Locale.ROOT));
        if (hit != null) return hit;
        double[] best = null;
        long bestPop = -1;
        for (String w : e.address().toUpperCase(Locale.ROOT).split("[^A-Z]+")) {
            if (w.length() < 5) continue;
            for (Place p : places.getOrDefault(w, List.of())) {
                if (p.state().equals(state) && p.population() > bestPop) {
                    best = new double[] {p.lat(), p.lng()};
                    bestPop = p.population();
                }
            }
        }
        return best;
    }

    private static double[] lookup(Map<String, List<Place>> places, String district, String state) {
        String key = district.toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
        for (String k : List.of(key, key.replace("DISTRICT", ""),
                key.replaceAll("(RURAL|URBAN|NORTH|SOUTH|EAST|WEST|CITY|CENTRAL)$", ""))) {
            for (Place p : places.getOrDefault(k, List.of())) {
                if (p.state().equals(state)) return new double[] {p.lat(), p.lng()};
            }
        }
        return null;
    }

    /** Districts whose names are not towns, mapped to their headquarters (data/district_hq.csv). */
    private static Map<String, double[]> loadDistrictHeadquarters() throws Exception {
        Map<String, double[]> out = new HashMap<>();
        try (BufferedReader in = new BufferedReader(new InputStreamReader(
                new ClassPathResource("data/district_hq.csv").getInputStream(), StandardCharsets.UTF_8))) {
            in.readLine();
            String line;
            while ((line = in.readLine()) != null) {
                List<String> f = Csv.split(line);
                if (f.size() < 4) continue;
                out.put(f.get(0).trim().toUpperCase(Locale.ROOT),
                        new double[] {Double.parseDouble(f.get(2)), Double.parseDouble(f.get(3))});
            }
        }
        return out;
    }

    /** GeoNames places in India (data/places_in.csv), keyed by name in capitals without spaces. */
    private static Map<String, List<Place>> loadPlaces() throws Exception {
        Map<String, List<Place>> out = new HashMap<>();
        try (BufferedReader in = new BufferedReader(new InputStreamReader(
                new ClassPathResource("data/places_in.csv").getInputStream(), StandardCharsets.UTF_8))) {
            in.readLine();
            String line;
            while ((line = in.readLine()) != null) {
                List<String> f = Csv.split(line);
                if (f.size() < 5) continue;
                String key = f.get(0).toUpperCase(Locale.ROOT).replaceAll("[^A-Z]", "");
                out.computeIfAbsent(key, k -> new ArrayList<>()).add(new Place(f.get(1),
                        Double.parseDouble(f.get(2)), Double.parseDouble(f.get(3)), Long.parseLong(f.get(4))));
            }
        }
        out.values().forEach(l -> l.sort((a, b) -> Long.compare(b.population(), a.population())));
        return out;
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static String tidy(String s) {
        return s.replaceAll("\\s+", " ").replace("â\u0080\u0093", "-").trim();
    }

    private static String title(String s) {
        StringBuilder b = new StringBuilder();
        for (String w : s.trim().toLowerCase(Locale.ROOT).split("\\s+")) {
            if (w.isEmpty()) continue;
            if (b.length() > 0) b.append(' ');
            b.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
        }
        return b.toString();
    }

    private static String normal(String s) {
        return s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }

    private static double round(double v) {
        return Math.round(v * 10000) / 10000.0;
    }

    private static String clip(String s, int max) {
        return s == null ? null : s.length() <= max ? s : s.substring(0, max);
    }

    private static void sleep(long ms) {
        try {
            Thread.sleep(ms);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
