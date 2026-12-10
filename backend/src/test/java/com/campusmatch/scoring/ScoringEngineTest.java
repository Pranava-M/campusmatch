package com.campusmatch.scoring;

import static org.assertj.core.api.Assertions.assertThat;

import com.campusmatch.scoring.Records.BranchYear;
import com.campusmatch.scoring.Records.CampusSnapshot;
import com.campusmatch.scoring.Records.HiringBrief;
import com.campusmatch.scoring.Records.ScoreComponent;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ScoringEngineTest {
    private final ScoringEngine engine = new ScoringEngine();
    private final Map<Branch, Double> frontend = Map.of(Branch.CSE, 1.0, Branch.IT, 1.0, Branch.ECE, 0.5);

    private CampusSnapshot campus(String naac, Integer nirf, BranchYear... rows) {
        return new CampusSnapshot(1, "Test College", "Coimbatore", 11, 77, 12, naac, nirf, List.of(rows));
    }

    private static BranchYear row(Branch b, int year, int grads, int placed, double median) {
        return new BranchYear(b, year, grads, placed, median, median * 1.1, median * 4);
    }

    @Test
    void componentsAddUpToTheTotalAndStayWithinTheirMaximum() {
        CampusScore s = engine.score(campus("A+", null,
                row(Branch.CSE, 2025, 200, 170, 5.5), row(Branch.CSE, 2026, 200, 180, 6.0),
                row(Branch.IT, 2026, 100, 85, 5.6)), new HiringBrief("Frontend", frontend, 10, 6.5));

        assertThat(s.components()).hasSize(5);
        assertThat(s.components().stream().mapToInt(ScoreComponent::points).sum()).isEqualTo(s.score());
        assertThat(s.components()).allSatisfy(c -> assertThat(c.points()).isBetween(0, c.maxPoints()));
        assertThat(s.score()).isBetween(0, 100);
        assertThat(s.latestYear()).isEqualTo(2026);
    }

    @Test
    void onlyBranchesThatFitTheRoleCount() {
        CampusScore s = engine.score(campus("A", null,
                row(Branch.CSE, 2026, 100, 90, 6.0), row(Branch.MECH, 2026, 300, 120, 3.0)),
                new HiringBrief("Frontend", frontend, 5, 6.0));

        assertThat(s.relevantGraduates()).isEqualTo(100);
        assertThat(s.medianLpa()).isEqualTo(6.0);
        assertThat(s.branches()).extracting(Records.BranchFit::branch).containsExactly(Branch.CSE);
    }

    @Test
    void partialFitBranchesCountByTheirWeight() {
        CampusScore s = engine.score(campus("A", null,
                row(Branch.CSE, 2026, 100, 90, 6.0), row(Branch.ECE, 2026, 100, 70, 5.0)),
                new HiringBrief("Frontend", frontend, 5, 6.0));

        assertThat(s.relevantGraduates()).isEqualTo(150); // 100 * 1.0 + 100 * 0.5
        assertThat(s.placementPercent()).isEqualTo(83.3); // (90 + 35) / 150
    }

    @Test
    void higherOfferNeverLowersTheScore() {
        CampusSnapshot c = campus("A", null, row(Branch.CSE, 2026, 200, 180, 6.0));
        int previous = -1;
        for (double offer = 3; offer <= 12; offer += 0.5) {
            int score = engine.score(c, new HiringBrief("Frontend", frontend, 10, offer)).score();
            assertThat(score).isGreaterThanOrEqualTo(previous);
            previous = score;
        }
    }

    @Test
    void offerWellBelowTheMedianIsFlaggedWithASuggestedOffer() {
        CampusScore s = engine.score(campus("A", null, row(Branch.CSE, 2026, 200, 180, 8.0)),
                new HiringBrief("Frontend", frontend, 10, 5.0));

        assertThat(s.verdict()).isEqualTo(Verdict.OFFER_BELOW_MARKET);
        assertThat(s.suggestedOfferLpa()).isGreaterThan(8.0);
        assertThat(s.insights().get(0)).startsWith("Raise your offer");
    }

    @Test
    void collegeWithoutRelevantBranchesHasNoPipeline() {
        CampusScore s = engine.score(campus("A", null, row(Branch.MECH, 2026, 100, 60, 3.5)),
                new HiringBrief("Frontend", frontend, 10, 6.0));

        assertThat(s.verdict()).isEqualTo(Verdict.NO_PIPELINE);
        assertThat(s.score()).isZero();
    }

    @Test
    void risingPlacementEarnsMoreTrendPointsThanFallingPlacement() {
        HiringBrief brief = new HiringBrief("Frontend", frontend, 10, 6.0);
        CampusScore rising = engine.score(campus("A", null,
                row(Branch.CSE, 2024, 100, 70, 6.0), row(Branch.CSE, 2026, 100, 90, 6.0)), brief);
        CampusScore falling = engine.score(campus("A", null,
                row(Branch.CSE, 2024, 100, 90, 6.0), row(Branch.CSE, 2026, 100, 70, 6.0)), brief);

        assertThat(points(rising, "trend")).isGreaterThan(points(falling, "trend"));
    }

    @Test
    void collegeWideDataIsUsedWhenNoBranchFiguresExist() {
        BranchYear all = new BranchYear(Branch.ALL_UG, 2024, 1000, 900, 6.0, 6.0, 0, 50, "https://example.org/nirf.pdf");
        CampusScore s = engine.score(campus("A", 67, all), new HiringBrief("Frontend", frontend, 10, 6.5, 0.5));

        assertThat(s.dataLevel()).isEqualTo("COLLEGE");
        assertThat(s.relevantGraduates()).isEqualTo(500); // half of 1000 assumed to fit the role
        assertThat(s.insights()).anyMatch(i -> i.contains("college-wide"));
    }

    @Test
    void branchFiguresWinOverCollegeWideOnes() {
        BranchYear all = new BranchYear(Branch.ALL_UG, 2024, 1000, 900, 6.0, 6.0, 0, 0, null);
        CampusScore s = engine.score(campus("A", null, all, row(Branch.CSE, 2024, 200, 180, 7.0)),
                new HiringBrief("Frontend", frontend, 10, 6.5, 0.5));

        assertThat(s.dataLevel()).isEqualTo("BRANCH");
        assertThat(s.relevantGraduates()).isEqualTo(200);
    }

    @Test
    void qualityUsesTheBetterOfNirfAndNaac() {
        assertThat(ScoringEngine.qualityPoints(45, "B")).isEqualTo(15);
        assertThat(ScoringEngine.qualityPoints(null, "A++")).isEqualTo(12);
        assertThat(ScoringEngine.qualityPoints(null, null)).isEqualTo(4);
    }

    private static int points(CampusScore s, String key) {
        return s.components().stream().filter(c -> c.key().equals(key)).findFirst().orElseThrow().points();
    }
}
