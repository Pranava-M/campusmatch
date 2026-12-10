package com.campusmatch.scoring;

import static org.assertj.core.api.Assertions.assertThat;

import com.campusmatch.scoring.Records.HiringPlan;
import com.campusmatch.scoring.Records.PlanStop;
import java.util.List;
import org.junit.jupiter.api.Test;

class HiringPlannerTest {
    private final HiringPlanner planner = new HiringPlanner();

    private static CampusScore campus(long id, int score, int expectedHires) {
        return new CampusScore(id, "College " + id, "City", 0, 0, 0, "A", null, "BRANCH", score, Verdict.GOOD, "Good match",
                List.of(), 2026, 100, 80, 6, 6.5, 0.3, 0.6, 60, expectedHires, 6.5,
                List.of(), List.of(), List.of());
    }

    @Test
    void visitsBestCampusesFirstUntilOpeningsAreFilled() {
        HiringPlan plan = planner.plan(List.of(campus(1, 70, 6), campus(2, 90, 5), campus(3, 80, 8)), 10);

        assertThat(plan.stops()).extracting(PlanStop::collegeId).containsExactly(2L, 3L);
        assertThat(plan.stops()).extracting(PlanStop::expectedHires).containsExactly(5, 5);
        assertThat(plan.shortfall()).isZero();
    }

    @Test
    void reportsShortfallWhenCampusesCannotCoverOpenings() {
        HiringPlan plan = planner.plan(List.of(campus(1, 70, 3), campus(2, 60, 2)), 10);

        assertThat(plan.covered()).isEqualTo(5);
        assertThat(plan.shortfall()).isEqualTo(5);
        assertThat(plan.summary()).contains("5 of 10");
    }
}
