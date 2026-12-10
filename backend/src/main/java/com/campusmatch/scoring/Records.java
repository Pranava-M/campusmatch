package com.campusmatch.scoring;

/**
 * Holder for the small value types the scoring engine works with.
 * They are plain Java records with no Spring or JPA dependency,
 * so the engine can be unit tested on its own.
 */
public final class Records {
    private Records() { }

    /** Placement result of one branch of one college for one passing-out year. */
    public record BranchYear(Branch branch, int year, int graduating, int placed,
                             double medianLpa, double averageLpa, double highestLpa,
                             int higherStudies, String source) {
        /** Convenience constructor for rows without higher-studies or source information. */
        public BranchYear(Branch branch, int year, int graduating, int placed,
                          double medianLpa, double averageLpa, double highestLpa) {
            this(branch, year, graduating, placed, medianLpa, averageLpa, highestLpa, 0, null);
        }
    }

    /** Everything the engine needs to know about one college. */
    public record CampusSnapshot(long collegeId, String name, String city,
                                 double latitude, double longitude, double distanceKm,
                                 String naacGrade, Integer nirfRank,
                                 java.util.List<BranchYear> stats) { }

    /**
     * What the HR team asked for. Branch weights come from the job role (1.0 = perfect fit).
     * allUgShare is the estimated share of all B.E./B.Tech graduates who fit the role; it is
     * used only for colleges that publish college-wide numbers instead of branch-wise ones.
     */
    public record HiringBrief(String roleName, java.util.Map<Branch, Double> branchWeights,
                              int openings, double offerLpa, double allUgShare) {
        public HiringBrief(String roleName, java.util.Map<Branch, Double> branchWeights, int openings, double offerLpa) {
            this(roleName, branchWeights, openings, offerLpa, 0.5);
        }
    }

    /** One of the five parts of the score, with a sentence explaining it. */
    public record ScoreComponent(String key, String label, int points, int maxPoints, String explanation) { }

    /** Latest-year numbers for one branch that counts towards the role. */
    public record BranchFit(Branch branch, String shortName, double weight, int graduating, int placed,
                            double placementPercent, double medianLpa, double averageLpa, double highestLpa) { }

    /** Relevant-branch placement rate and median for one year. */
    public record YearPoint(int year, double placementPercent, double medianLpa) { }

    /** One campus the planner suggests visiting, and how many hires to expect there. */
    public record PlanStop(long collegeId, String name, int score, int expectedHires) { }

    public record HiringPlan(int openings, int covered, int shortfall,
                             java.util.List<PlanStop> stops, String summary) { }
}
