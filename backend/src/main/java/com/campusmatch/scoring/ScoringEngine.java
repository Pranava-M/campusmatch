package com.campusmatch.scoring;

import com.campusmatch.scoring.Records.BranchFit;
import com.campusmatch.scoring.Records.BranchYear;
import com.campusmatch.scoring.Records.CampusSnapshot;
import com.campusmatch.scoring.Records.HiringBrief;
import com.campusmatch.scoring.Records.ScoreComponent;
import com.campusmatch.scoring.Records.YearPoint;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Scores one campus against one hiring brief, out of 100.
 *
 * <pre>
 *  Package competitiveness  30  share of relevant-branch students who got less than your offer
 *  Placement strength       25  placement rate of the branches that fit the role
 *  Talent pool              20  graduates who would find your offer attractive, vs. what you need
 *  Placement trend          10  is placement in those branches rising or falling over the years
 *  Institution quality      15  NIRF rank or NAAC grade
 * </pre>
 *
 * Only branches that fit the role count, and each one counts in proportion to
 * its weight for the role (a Frontend role counts CSE fully and ECE at half).
 */
public class ScoringEngine {
    /** Interested graduates needed per hire (apply, clear rounds, accept: roughly 1 in 10). */
    public static final int CANDIDATES_PER_HIRE = 10;
    /** Beating this share of packages earns no package points... */
    public static final double ZERO_PACKAGE_PERCENTILE = 0.20;
    /** ...and beating this share earns full package points. */
    public static final double FULL_PACKAGE_PERCENTILE = 0.70;
    /** Placement rate that earns no placement points; 95% earns full points. */
    public static final double ZERO_PLACEMENT_RATE = 0.40;
    public static final double FULL_PLACEMENT_RATE = 0.95;
    /** Below this share the offer is flagged as under the campus's market. */
    public static final double LOW_OFFER_PERCENTILE = 0.40;
    /** The suggested offer beats this share of packages. */
    public static final double TARGET_PERCENTILE = 0.60;

    private record Aggregate(double grads, double placed, double median, double average) {
        double rate() { return grads == 0 ? 0 : placed / grads; }
    }

    public CampusScore score(CampusSnapshot campus, HiringBrief brief) {
        Map<Branch, Double> weights = brief.branchWeights();
        List<BranchYear> relevant = usable(campus.stats(), weights);
        boolean collegeLevel = false;
        if (relevant.isEmpty() && brief.allUgShare() > 0) {
            // No branch-wise numbers: fall back to college-wide figures, counting only the
            // estimated share of graduates who are in branches that fit the role.
            weights = Map.of(Branch.ALL_UG, brief.allUgShare());
            relevant = usable(campus.stats(), weights);
            collegeLevel = !relevant.isEmpty();
        }
        if (relevant.isEmpty()) return noPipeline(campus);
        final Map<Branch, Double> w = weights;

        int latest = relevant.stream().mapToInt(BranchYear::year).max().getAsInt();
        List<BranchYear> current = relevant.stream()
                .filter(s -> s.year() == latest)
                .sorted(Comparator.comparingDouble((BranchYear s) -> -weight(w, s.branch()))
                        .thenComparing(s -> -s.graduating()))
                .toList();
        Aggregate now = aggregate(current, w);

        // Package competitiveness
        SalaryModel salaries = SalaryModel.fromMedianAndAverage(now.median(), now.average());
        double offer = brief.offerLpa();
        double percentile = salaries.percentileOf(offer);
        int packagePoints = points(30, (percentile - ZERO_PACKAGE_PERCENTILE)
                / (FULL_PACKAGE_PERCENTILE - ZERO_PACKAGE_PERCENTILE));
        String branchNames = collegeLevel ? "all B.E./B.Tech branches"
                : current.stream().map(s -> s.branch().shortName()).distinct().collect(Collectors.joining(", "));

        // Placement strength
        int placementPoints = points(25, (now.rate() - ZERO_PLACEMENT_RATE)
                / (FULL_PLACEMENT_RATE - ZERO_PLACEMENT_RATE));

        // Talent pool
        int pool = (int) Math.round(now.grads());
        int reachable = (int) Math.round(now.grads() * percentile);
        int needed = brief.openings() * CANDIDATES_PER_HIRE;
        int talentPoints = points(20, (double) reachable / needed);
        int expectedHires = Math.min(brief.openings(), reachable / CANDIDATES_PER_HIRE);

        // Placement trend
        List<YearPoint> trend = trend(relevant, w);
        YearPoint first = trend.get(0);
        YearPoint last = trend.get(trend.size() - 1);
        double change = (last.placementPercent() - first.placementPercent()) / 100;
        int trendPoints;
        String trendText;
        if (trend.size() < 2) {
            trendPoints = 6;
            trendText = "Only one year of data, so the trend is unknown.";
        } else {
            trendPoints = points(10, 0.6 + change * 4);
            trendText = String.format("Placement %s from %.0f%% in %d to %.0f%% in %d.",
                    change >= 0.005 ? "rose" : change <= -0.005 ? "fell" : "held steady",
                    first.placementPercent(), first.year(), last.placementPercent(), last.year());
        }

        // Institution quality
        int qualityPoints = qualityPoints(campus.nirfRank(), campus.naacGrade());

        List<ScoreComponent> components = List.of(
                new ScoreComponent("package", "Package competitiveness", packagePoints, 30,
                        String.format("%.1f LPA beats %.0f%% of packages in %s (median %.1f LPA).",
                                offer, percentile * 100, branchNames, now.median())),
                new ScoreComponent("placement", "Placement strength", placementPoints, 25,
                        String.format("%.0f%% of %s graduates were placed in %d.", now.rate() * 100,
                                collegeLevel ? "all B.E./B.Tech" : "relevant", latest)),
                new ScoreComponent("talent", "Talent pool", talentPoints, 20,
                        String.format("About %d of %d %s graduates would find your offer attractive. "
                                + "You need about %d candidates for %d openings.",
                                reachable, pool, collegeLevel ? "estimated matching" : "relevant",
                                needed, brief.openings())),
                new ScoreComponent("trend", "Placement trend", trendPoints, 10, trendText),
                new ScoreComponent("quality", "Institution quality", qualityPoints, 15,
                        qualityText(campus.nirfRank(), campus.naacGrade())));
        int total = components.stream().mapToInt(ScoreComponent::points).sum();

        double target = salaries.packageAt(TARGET_PERCENTILE);
        double suggested = offer >= target ? offer : Math.ceil(target * 10) / 10;

        Verdict verdict = percentile < LOW_OFFER_PERCENTILE ? Verdict.OFFER_BELOW_MARKET
                : total >= 80 ? Verdict.STRONG
                : total >= 65 ? Verdict.GOOD
                : total >= 50 ? Verdict.FAIR
                : Verdict.WEAK;

        List<BranchFit> branches = current.stream().map(s -> new BranchFit(s.branch(), s.branch().shortName(),
                weight(w, s.branch()), s.graduating(), s.placed(),
                Stats.round1(100.0 * s.placed() / s.graduating()),
                s.medianLpa(), s.averageLpa(), s.highestLpa())).toList();

        List<String> insights = new java.util.ArrayList<>(
                insights(brief, percentile, suggested, branches, expectedHires, change, trend));
        if (collegeLevel) {
            insights.add(String.format("This college publishes college-wide figures only, so the talent pool assumes "
                    + "about %.0f%% of its graduates are in branches that fit the role.", brief.allUgShare() * 100));
        }

        return new CampusScore(campus.collegeId(), campus.name(), campus.city(),
                campus.latitude(), campus.longitude(), Stats.round1(campus.distanceKm()),
                campus.naacGrade(), campus.nirfRank(), collegeLevel ? "COLLEGE" : "BRANCH",
                total, verdict, verdict.label(), components,
                latest, pool, Stats.round1(now.rate() * 100), Stats.round2(now.median()),
                Stats.round2(now.average()), Stats.round2(salaries.sigma()),
                Stats.round2(percentile), reachable, expectedHires, suggested,
                branches, trend, insights);
    }

    private static List<String> insights(HiringBrief brief, double percentile, double suggested,
                                         List<BranchFit> branches, int expectedHires,
                                         double change, List<YearPoint> trend) {
        List<String> out = new ArrayList<>();
        if (percentile >= FULL_PACKAGE_PERCENTILE) {
            out.add("Your offer is in the top 30% of packages here, so expect strong interest.");
        } else if (percentile >= TARGET_PERCENTILE) {
            out.add(String.format("Your offer beats %.0f%% of packages here, which is competitive.", percentile * 100));
        } else if (percentile >= 0.5) {
            out.add(String.format("Your offer is just above the median. Raise it to %.1f LPA to beat 60%% of packages.",
                    suggested));
        } else {
            out.add(String.format("Raise your offer to %.1f LPA to beat 60%% of packages here.", suggested));
        }
        branches.stream()
                .filter(b -> b.weight() >= 0.8 && b.branch() != Branch.ALL_UG)
                .max(Comparator.comparingDouble(BranchFit::placementPercent))
                .ifPresent(b -> out.add(String.format("%s is the strongest fit: %.0f%% placed at a median of %.1f LPA.",
                        b.shortName(), b.placementPercent(), b.medianLpa())));
        if (expectedHires >= brief.openings()) {
            out.add(String.format("This campus alone could fill all %d openings.", brief.openings()));
        } else {
            out.add(String.format("This campus alone can likely fill about %d of your %d openings.",
                    expectedHires, brief.openings()));
        }
        if (trend.size() > 1 && change <= -0.05) {
            out.add(String.format("Placement fell %.0f points since %d. Ask the placement cell why.",
                    -change * 100, trend.get(0).year()));
        }
        return out;
    }

    private static List<YearPoint> trend(List<BranchYear> relevant, Map<Branch, Double> weights) {
        Map<Integer, List<BranchYear>> byYear = new TreeMap<>(
                relevant.stream().collect(Collectors.groupingBy(BranchYear::year)));
        List<YearPoint> points = new ArrayList<>();
        byYear.forEach((year, rows) -> {
            Aggregate a = aggregate(rows, weights);
            points.add(new YearPoint(year, Stats.round1(a.rate() * 100), Stats.round2(a.median())));
        });
        return points;
    }

    private static Aggregate aggregate(List<BranchYear> rows, Map<Branch, Double> weights) {
        double grads = 0, placed = 0, medianSum = 0, averageSum = 0;
        for (BranchYear s : rows) {
            double w = weight(weights, s.branch());
            grads += w * s.graduating();
            placed += w * s.placed();
            medianSum += w * s.graduating() * s.medianLpa();
            averageSum += w * s.graduating() * Math.max(s.averageLpa(), s.medianLpa());
        }
        return new Aggregate(grads, placed, grads == 0 ? 0 : medianSum / grads, grads == 0 ? 0 : averageSum / grads);
    }

    static int qualityPoints(Integer nirfRank, String naacGrade) {
        int nirf = nirfRank == null ? 0 : nirfRank <= 50 ? 15 : nirfRank <= 100 ? 13 : nirfRank <= 200 ? 11 : 8;
        int naac = switch (naacGrade == null ? "" : naacGrade.trim().toUpperCase()) {
            case "A++" -> 12;
            case "A+" -> 10;
            case "A" -> 9;
            case "B++" -> 7;
            case "B+" -> 6;
            case "B" -> 5;
            default -> 4;
        };
        return Math.max(nirf, naac);
    }

    private static String qualityText(Integer nirfRank, String naacGrade) {
        boolean hasNaac = naacGrade != null && !naacGrade.isBlank();
        if (nirfRank != null && hasNaac) return "NIRF rank " + nirfRank + " and NAAC grade " + naacGrade + ".";
        if (nirfRank != null) return "NIRF rank " + nirfRank + ".";
        if (hasNaac) return "NAAC grade " + naacGrade + ", not in the NIRF ranking.";
        return "No NIRF rank or NAAC grade on record.";
    }

    private static CampusScore noPipeline(CampusSnapshot c) {
        return new CampusScore(c.collegeId(), c.name(), c.city(), c.latitude(), c.longitude(),
                Stats.round1(c.distanceKm()), c.naacGrade(), c.nirfRank(), "NONE", 0, Verdict.NO_PIPELINE,
                Verdict.NO_PIPELINE.label(), List.of(), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                List.of(), List.of(), List.of("This college has no branches that fit the role."));
    }

    private static List<BranchYear> usable(List<BranchYear> stats, Map<Branch, Double> weights) {
        return stats.stream()
                .filter(s -> weight(weights, s.branch()) > 0 && s.graduating() > 0 && s.medianLpa() > 0)
                .toList();
    }

    private static double weight(Map<Branch, Double> weights, Branch branch) {
        Double w = weights.get(branch);
        return w == null ? 0 : w;
    }

    private static int points(int max, double fraction) {
        return (int) Math.round(max * Stats.clamp01(fraction));
    }
}
