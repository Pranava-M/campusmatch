package com.campusmatch.data;

import com.campusmatch.scoring.Branch;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Reads the CSV files in src/main/resources/data. Plain Java, so the same parsing
 * is used by the startup seeder and the admin CSV import.
 *
 * Two datasets ship with the app:
 *   data/real/  real colleges from NIRF 2025 filings (college-wide figures, with sources)
 *   data/demo/  fictional colleges with branch-wise figures, for demos and tests
 * Job roles (data/roles.csv) are shared by both.
 */
public final class DemoDataset {
    public static final String REAL = "real";
    public static final String DEMO = "demo";

    private DemoDataset() { }

    public record CityRow(String name, String state, double latitude, double longitude) { }

    public record CollegeRow(String code, String name, String city, String state, double latitude,
                             double longitude, String naacGrade, Integer nirfRank, String nirfRankLabel,
                             String institutionType, Integer established, String dataNote) { }

    public record StatRow(String collegeCode, Branch branch, int year, int graduating, int placed,
                          double medianLpa, double averageLpa, double highestLpa,
                          int higherStudies, String source) { }

    public record RoleRow(String code, String name, String category,
                          Map<Branch, Double> branchWeights, List<String> skills, double allUgShare) { }

    public static List<CityRow> cities(String set) {
        return load(set + "/cities.csv").stream().map(r -> new CityRow(r.get("name"), r.get("state"),
                r.getDouble("latitude"), r.getDouble("longitude"))).toList();
    }

    public static List<CollegeRow> colleges(String set) {
        return load(set + "/colleges.csv").stream().map(DemoDataset::college).toList();
    }

    public static List<StatRow> branchStats(String set) {
        return load(set + "/branch_stats.csv").stream().map(DemoDataset::stat).toList();
    }

    public static List<RoleRow> roles() {
        return load("roles.csv").stream().map(r -> new RoleRow(r.get("code"), r.get("name"),
                r.get("category"), weights(r.get("branchWeights")),
                Arrays.stream(r.get("skills").split("\\|")).map(String::trim).toList(),
                r.getOrNull("allUgShare") == null ? 0.5 : r.getDouble("allUgShare"))).toList();
    }

    public static CollegeRow college(Csv.Row r) {
        Integer rank = integer(r, "nirfRank");
        String label = r.getOrNull("nirfRankLabel");
        return new CollegeRow(r.get("code"), r.get("name"), r.get("city"), r.get("state"),
                r.getDouble("latitude"), r.getDouble("longitude"), r.getOrNull("naacGrade"),
                rank, label != null ? label : rank == null ? null : String.valueOf(rank),
                r.getOrNull("institutionType"), integer(r, "established"), r.getOrNull("dataNote"));
    }

    /** Parses and checks one branch-statistics row. */
    public static StatRow stat(Csv.Row r) {
        Branch branch;
        try {
            branch = Branch.parse(r.get("branch"));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("line " + r.line() + ": " + e.getMessage());
        }
        double median = r.getDouble("medianLpa");
        StatRow s = new StatRow(r.get("collegeCode"), branch, r.getInt("year"), r.getInt("graduating"),
                r.getInt("placed"), median,
                r.getOrNull("averageLpa") == null ? median : r.getDouble("averageLpa"),
                r.getOrNull("highestLpa") == null ? 0 : r.getDouble("highestLpa"),
                r.getOrNull("higherStudies") == null ? 0 : r.getInt("higherStudies"),
                r.getOrNull("source"));
        if (s.graduating() <= 0) throw new IllegalArgumentException("line " + r.line() + ": graduating must be above 0");
        if (s.placed() < 0 || s.placed() > s.graduating()) {
            throw new IllegalArgumentException("line " + r.line() + ": placed must be between 0 and graduating");
        }
        if (s.medianLpa() <= 0) throw new IllegalArgumentException("line " + r.line() + ": medianLpa must be above 0");
        return s;
    }

    /** "CSE:1|IT:0.8" to a map. */
    public static Map<Branch, Double> weights(String spec) {
        Map<Branch, Double> map = new EnumMap<>(Branch.class);
        for (String part : spec.split("\\|")) {
            String[] kv = part.split(":");
            map.put(Branch.parse(kv[0]), Double.parseDouble(kv[1].trim()));
        }
        return map;
    }

    private static Integer integer(Csv.Row r, String column) {
        String v = r.getOrNull(column);
        if (v == null) return null;
        try {
            return Integer.valueOf(v);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("line " + r.line() + ": " + column + " must be a whole number");
        }
    }

    private static List<Csv.Row> load(String file) {
        try (InputStream in = DemoDataset.class.getResourceAsStream("/data/" + file)) {
            if (in == null) throw new IllegalStateException("Missing data file: " + file);
            return Csv.read(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
