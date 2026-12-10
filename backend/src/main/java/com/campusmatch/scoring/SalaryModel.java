package com.campusmatch.scoring;

/**
 * Models the packages placed students received as a log-normal distribution.
 *
 * Placement reports usually give only the median and the average package.
 * For a log-normal distribution, average = median * exp(sigma^2 / 2), so
 * sigma = sqrt(2 * ln(average / median)). That one number tells us how spread
 * out the packages are, which lets us ask: "what share of students here got
 * less than our offer?"
 */
public record SalaryModel(double medianLpa, double sigma) {
    static final double DEFAULT_SIGMA = 0.35;
    static final double MIN_SIGMA = 0.15;
    static final double MAX_SIGMA = 0.90;

    public static SalaryModel fromMedianAndAverage(double medianLpa, double averageLpa) {
        if (medianLpa <= 0) throw new IllegalArgumentException("median must be positive");
        double sigma = averageLpa > medianLpa
                ? Math.sqrt(2 * Math.log(averageLpa / medianLpa))
                : DEFAULT_SIGMA;
        return new SalaryModel(medianLpa, Math.max(MIN_SIGMA, Math.min(MAX_SIGMA, sigma)));
    }

    /** Share (0 to 1) of placed students whose package was below the given offer. */
    public double percentileOf(double offerLpa) {
        if (offerLpa <= 0) return 0;
        return Stats.normalCdf((Math.log(offerLpa) - Math.log(medianLpa)) / sigma);
    }

    /** Package needed to beat the given share of placed students. */
    public double packageAt(double percentile) {
        return medianLpa * Math.exp(sigma * Stats.normalQuantile(percentile));
    }
}
