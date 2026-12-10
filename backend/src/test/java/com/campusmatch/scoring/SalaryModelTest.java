package com.campusmatch.scoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

class SalaryModelTest {

    @Test
    void sigmaIsRecoveredFromMedianAndAverage() {
        double sigma = 0.4;
        double average = 6.0 * Math.exp(sigma * sigma / 2);
        assertThat(SalaryModel.fromMedianAndAverage(6.0, average).sigma()).isCloseTo(0.4, within(1e-9));
    }

    @Test
    void offeringTheMedianBeatsHalfOfPackages() {
        SalaryModel m = SalaryModel.fromMedianAndAverage(6.0, 6.6);
        assertThat(m.percentileOf(6.0)).isCloseTo(0.5, within(1e-6));
    }

    @Test
    void percentileAndPackageAreInverses() {
        SalaryModel m = SalaryModel.fromMedianAndAverage(5.0, 5.8);
        for (double p = 0.05; p < 1; p += 0.15) {
            assertThat(m.percentileOf(m.packageAt(p))).isCloseTo(p, within(1e-4));
        }
    }

    @Test
    void normalDistributionMatchesKnownValues() {
        assertThat(Stats.normalCdf(1.96)).isCloseTo(0.975, within(1e-4));
        assertThat(Stats.normalQuantile(0.975)).isCloseTo(1.96, within(1e-3));
        assertThat(Stats.normalQuantile(0.01)).isCloseTo(-2.3263, within(1e-3));
    }

    @Test
    void averageBelowMedianFallsBackToDefaultSpread() {
        assertThat(SalaryModel.fromMedianAndAverage(6.0, 5.0).sigma()).isEqualTo(SalaryModel.DEFAULT_SIGMA);
    }
}
