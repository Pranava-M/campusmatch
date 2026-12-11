package com.campusmatch.search;

import com.campusmatch.domain.BranchStat;
import com.campusmatch.domain.BranchStatRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.scoring.Branch;
import com.campusmatch.scoring.Records.BranchYear;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Every college with its headline numbers, for the all-India explorer: no role or offer involved.
 * Each year's figures are summed over branches; the median is the graduate-weighted mean of branch medians
 * (exact when a college reports college-wide figures only, as the NIRF data does).
 */
@RestController
@RequestMapping("/api/explore")
public class ExploreController {

    public record YearSummary(int year, int graduating, int placed, double placementPercent, double medianLpa,
                              int higherStudies) { }

    public record CollegeSummary(long id, String name, String city, String state, double latitude, double longitude,
                                 Integer nirfRank, String nirfRankLabel, String institutionType, String source,
                                 List<YearSummary> years) { }

    private final CollegeRepository colleges;
    private final BranchStatRepository stats;

    public ExploreController(CollegeRepository colleges, BranchStatRepository stats) {
        this.colleges = colleges;
        this.stats = stats;
    }

    @GetMapping("/colleges")
    @Transactional(readOnly = true)
    public List<CollegeSummary> colleges() {
        List<College> all = colleges.findAll();
        Map<Long, List<BranchStat>> byCollege = stats.findForColleges(all.stream().map(College::getId).toList())
                .stream().collect(Collectors.groupingBy(s -> s.getCollege().getId()));
        List<CollegeSummary> out = new ArrayList<>();
        for (College c : all) {
            List<BranchStat> rows = byCollege.getOrDefault(c.getId(), List.of());
            if (rows.isEmpty()) continue; // listed-only colleges come from /listed
            // Prefer branch-wise rows; fall back to the college-wide row
            boolean hasBranches = rows.stream().anyMatch(r -> r.getBranch() != Branch.ALL_UG);
            TreeMap<Integer, List<BranchYear>> byYear = new TreeMap<>();
            String source = null;
            for (BranchStat r : rows) {
                if (hasBranches == (r.getBranch() == Branch.ALL_UG)) continue;
                BranchYear y = r.toBranchYear();
                byYear.computeIfAbsent(y.year(), k -> new ArrayList<>()).add(y);
                if (source == null && y.source() != null && !y.source().isBlank()) source = y.source();
            }
            List<YearSummary> years = new ArrayList<>();
            byYear.forEach((year, list) -> {
                int grads = list.stream().mapToInt(BranchYear::graduating).sum();
                int placed = list.stream().mapToInt(BranchYear::placed).sum();
                int higher = list.stream().mapToInt(BranchYear::higherStudies).sum();
                double median = grads == 0 ? 0
                        : list.stream().mapToDouble(b -> b.medianLpa() * b.graduating()).sum() / grads;
                double pct = grads == 0 ? 0 : 100.0 * placed / grads;
                years.add(new YearSummary(year, grads, placed, Math.round(pct * 10) / 10.0,
                        Math.round(median * 100) / 100.0, higher));
            });
            out.add(new CollegeSummary(c.getId(), c.getName(), c.getCity(), c.getState(), c.getLatitude(),
                    c.getLongitude(), c.getNirfRank(), c.getNirfRankLabel(), c.getInstitutionType(), source, years));
        }
        out.sort(Comparator.comparing((CollegeSummary s) -> s.nirfRank() == null ? Integer.MAX_VALUE : s.nirfRank())
                .thenComparing(CollegeSummary::name));
        return out;
    }

    /** Colleges listed from the AICTE directory (no placement data), compact: id, name, city, state, lat, lng, type, programmes. */
    @GetMapping("/listed")
    @Transactional(readOnly = true)
    public List<Object[]> listed() {
        return colleges.findListed(com.campusmatch.data.DirectoryImporter.CODE_PREFIX + "%");
    }
}
