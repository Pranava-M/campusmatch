package com.campusmatch.scoring;

import com.campusmatch.scoring.Records.BranchFit;
import com.campusmatch.scoring.Records.ScoreComponent;
import com.campusmatch.scoring.Records.YearPoint;
import java.util.List;

/** The full, explainable result of scoring one campus against one hiring brief. */
public record CampusScore(
        long collegeId,
        String name,
        String city,
        double latitude,
        double longitude,
        double distanceKm,
        String naacGrade,
        Integer nirfRank,
        /** BRANCH when branch-wise data was used, COLLEGE when only college-wide figures exist. */
        String dataLevel,
        int score,
        Verdict verdict,
        String verdictLabel,
        List<ScoreComponent> components,
        int latestYear,
        int relevantGraduates,
        double placementPercent,
        double medianLpa,
        double averageLpa,
        double salarySigma,
        double offerPercentile,
        int reachableCandidates,
        int expectedHires,
        double suggestedOfferLpa,
        List<BranchFit> branches,
        List<YearPoint> trend,
        List<String> insights) { }
