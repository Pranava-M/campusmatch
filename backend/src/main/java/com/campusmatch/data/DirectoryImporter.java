package com.campusmatch.data;

import com.campusmatch.domain.City;
import com.campusmatch.domain.CityRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.scoring.Stats;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * Loads a directory of engineering and technical colleges across India from OpenStreetMap
 * (amenity=college or university whose name says engineering, technology or polytechnic).
 * These colleges publish no NIRF placement figures, so they are listed on maps and in search
 * but never scored. Runs once in the background on first start; admins can run it again.
 * Data © OpenStreetMap contributors, available under the Open Database Licence.
 */
@Component
public class DirectoryImporter {
    public static final String CODE_PREFIX = "OSM-";
    private static final Logger log = LoggerFactory.getLogger(DirectoryImporter.class);

    private static final String QUERY = """
            [out:json][timeout:180][bbox:%s];
            nwr["amenity"~"^(college|university)$"]["name"~"ngineer|echnolog|olytechnic|IIT|NIT|IIIT|Engg|B.Tech",i];
            out center tags;
            """;
    /** India split into tiles (south,west,north,east) so each query stays light for the public servers. */
    private static final List<String> TILES = List.of(
            "6.5,68.0,15.0,80.0", "6.5,80.0,15.0,97.5", "15.0,68.0,20.0,78.0", "15.0,78.0,20.0,97.5",
            "20.0,68.0,24.5,78.0", "20.0,78.0,24.5,97.5", "24.5,68.0,29.0,78.0", "24.5,78.0,29.0,97.5",
            "29.0,68.0,35.7,97.5");
    private static final List<String> ENDPOINTS = List.of(
            "https://overpass-api.de/api/interpreter",
            "https://overpass.private.coffee/api/interpreter",
            "https://overpass.kumi.systems/api/interpreter");
    /** A listed college must be this close to a known Indian city or town, which also drops neighbouring countries. */
    private static final double MAX_KM_FROM_TOWN = 45;

    public record Status(String state, long listed, String message) { }

    private final CollegeRepository colleges;
    private final CityRepository cities;
    private final ObjectMapper json;
    private final boolean autoImport;
    private final AtomicReference<Status> status = new AtomicReference<>(new Status("idle", 0, null));

    public DirectoryImporter(CollegeRepository colleges, CityRepository cities, ObjectMapper json,
                             @Value("${campusmatch.directory.auto-import:true}") boolean autoImport) {
        this.colleges = colleges;
        this.cities = cities;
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
        status.set(new Status("running", 0, "Fetching colleges from OpenStreetMap"));
        Thread t = new Thread(this::run, "directory-import");
        t.setDaemon(true);
        t.start();
        return true;
    }

    private void run() {
        List<String> todo = new ArrayList<>(TILES);
        int added = 0;
        // Each part is saved as soon as it arrives; parts that fail are tried again after the others
        for (int pass = 1; pass <= 3 && !todo.isEmpty(); pass++) {
            List<String> failed = new ArrayList<>();
            for (int i = 0; i < todo.size(); i++) {
                status.set(new Status("running", 0, "Fetching part " + (i + 1) + " of " + todo.size()
                        + (pass > 1 ? " (retry " + pass + ")" : "") + " from OpenStreetMap"));
                try {
                    List<JsonNode> elements = new ArrayList<>();
                    fetch(QUERY.formatted(todo.get(i))).path("elements").forEach(elements::add);
                    added += store(elements);
                } catch (Exception e) {
                    failed.add(todo.get(i));
                    log.warn("College directory: part {} failed: {}", todo.get(i), e.getMessage());
                }
            }
            todo = failed;
        }
        String msg = "Added or updated " + added + " listed colleges"
                + (todo.isEmpty() ? "" : "; " + todo.size() + " of " + TILES.size() + " parts could not be fetched, run it again later");
        status.set(new Status(todo.isEmpty() ? "done" : "partial", 0, msg));
        log.info("College directory: {}", msg);
    }

    /** Tries each server, and if all are busy waits and tries again, for up to about ten minutes. */
    private JsonNode fetch(String query) throws Exception {
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(20)).build();
        String body = "data=" + URLEncoder.encode(query, StandardCharsets.UTF_8);
        Exception last = null;
        for (int round = 0; round < 3; round++) {
          if (round > 0) Thread.sleep(30_000L);
          for (String url : ENDPOINTS) {
            try {
                HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(300))
                        .header("Content-Type", "application/x-www-form-urlencoded")
                        .header("User-Agent", "CampusMatch/1.0 (student project)")
                        .POST(HttpRequest.BodyPublishers.ofString(body)).build();
                HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() == 200 && res.body().startsWith("{")) return json.readTree(res.body());
                last = new IllegalStateException(url + " answered " + res.statusCode());
            } catch (Exception e) {
                last = e;
            }
          }
        }
        throw last == null ? new IllegalStateException("No Overpass server answered") : last;
    }

    private int store(List<JsonNode> elements) {
        List<City> towns = cities.findAll();
        List<College> existing = colleges.findAll();
        Set<String> knownNames = new HashSet<>();
        List<College> withData = new ArrayList<>();
        for (College c : existing) {
            if (c.getCode().startsWith(CODE_PREFIX)) continue;
            knownNames.add(normal(c.getName()));
            withData.add(c);
        }
        Set<String> seenNames = new HashSet<>();
        List<College> batch = new ArrayList<>();
        int added = 0;
        for (JsonNode e : elements) {
            String name = e.path("tags").path("name").asText("").trim();
            double lat = e.has("lat") ? e.path("lat").asDouble() : e.path("center").path("lat").asDouble(Double.NaN);
            double lng = e.has("lon") ? e.path("lon").asDouble() : e.path("center").path("lon").asDouble(Double.NaN);
            if (name.length() < 6 || Double.isNaN(lat) || Double.isNaN(lng)) continue;
            String key = normal(name);
            // Skip colleges we already have with real data, and duplicates mapped twice
            if (knownNames.contains(key) || !seenNames.add(key + Math.round(lat * 20) + Math.round(lng * 20))) continue;
            if (withData.stream().anyMatch(c -> Stats.distanceKm(lat, lng, c.getLatitude(), c.getLongitude()) < 0.4
                    && similar(normal(c.getName()), key))) continue;
            City town = nearest(towns, lat, lng);
            if (town == null) continue;
            String code = CODE_PREFIX + e.path("type").asText("n").charAt(0) + e.path("id").asText();
            College c = colleges.findByCode(code).orElse(null);
            String type = name.toLowerCase(Locale.ROOT).contains("polytechnic") ? "Polytechnic"
                    : name.toLowerCase(Locale.ROOT).contains("university") ? "University" : "College";
            String note = "Listed from OpenStreetMap. This college publishes no NIRF placement figures, so it is "
                    + "shown on maps and in search but not scored.";
            if (c == null) {
                c = new College(code, clip(name, 250), town.getName(), town.getState(), lat, lng, null, null, null,
                        type, null, note);
            } else {
                c.update(clip(name, 250), town.getName(), town.getState(), lat, lng, null, null, null, type, null, note);
            }
            batch.add(c);
            added++;
            if (batch.size() >= 500) {
                colleges.saveAll(batch);
                batch.clear();
                status.set(new Status("running", 0, "Saved " + added + " listed colleges"));
            }
        }
        colleges.saveAll(batch);
        return added;
    }

    private static City nearest(List<City> towns, double lat, double lng) {
        City best = null;
        double bestKm = MAX_KM_FROM_TOWN;
        for (City t : towns) {
            if (Math.abs(t.getLatitude() - lat) > 0.6 || Math.abs(t.getLongitude() - lng) > 0.7) continue;
            double km = Stats.distanceKm(lat, lng, t.getLatitude(), t.getLongitude());
            if (km < bestKm) { bestKm = km; best = t; }
        }
        return best;
    }

    private static String normal(String s) {
        return s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", " ").trim();
    }

    private static boolean similar(String a, String b) {
        return a.contains(b) || b.contains(a);
    }

    private static String clip(String s, int max) {
        return s.length() <= max ? s : s.substring(0, max);
    }
}
