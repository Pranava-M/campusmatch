package com.campusmatch.scoring;

import com.campusmatch.scoring.Records.HiringPlan;
import com.campusmatch.scoring.Records.PlanStop;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * Turns a ranked list of campuses into a visiting plan: go to the best-scoring
 * campuses first and stop once the expected hires cover the openings.
 */
public class HiringPlanner {

    public HiringPlan plan(List<CampusScore> campuses, int openings) {
        List<CampusScore> ranked = campuses.stream()
                .filter(c -> c.verdict() != Verdict.NO_PIPELINE && c.expectedHires() > 0)
                .sorted(Comparator.comparingInt(CampusScore::score).reversed())
                .toList();
        List<PlanStop> stops = new ArrayList<>();
        int remaining = openings;
        for (CampusScore c : ranked) {
            if (remaining == 0) break;
            int hires = Math.min(remaining, c.expectedHires());
            stops.add(new PlanStop(c.collegeId(), c.name(), c.score(), hires));
            remaining -= hires;
        }
        int covered = openings - remaining;
        String summary;
        if (stops.isEmpty()) {
            summary = "No campus in this area is likely to accept this offer. Raise the offer or widen the search.";
        } else if (remaining == 0) {
            summary = String.format("Visit %d %s to fill all %d openings.",
                    stops.size(), stops.size() == 1 ? "campus" : "campuses", openings);
        } else {
            summary = String.format("These campuses cover about %d of %d openings. "
                    + "Raise the offer or widen the search to close the gap.", covered, openings);
        }
        return new HiringPlan(openings, covered, remaining, stops, summary);
    }
}
