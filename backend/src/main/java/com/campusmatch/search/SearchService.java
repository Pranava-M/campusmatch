package com.campusmatch.search;

import com.campusmatch.domain.BranchStat;
import com.campusmatch.domain.BranchStatRepository;
import com.campusmatch.domain.City;
import com.campusmatch.domain.CityRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.domain.JobRole;
import com.campusmatch.domain.JobRoleRepository;
import com.campusmatch.scoring.CampusScore;
import com.campusmatch.scoring.HiringPlanner;
import com.campusmatch.scoring.Records.BranchYear;
import com.campusmatch.scoring.Records.CampusSnapshot;
import com.campusmatch.scoring.Records.HiringBrief;
import com.campusmatch.scoring.Records.HiringPlan;
import com.campusmatch.scoring.ScoringEngine;
import com.campusmatch.scoring.Stats;
import com.campusmatch.scoring.Verdict;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class SearchService {
    public static final int DEFAULT_RADIUS_KM = 40;

    public record RoleSummary(String code, String name, String category, List<String> skills,
                              Map<String, Double> branchWeights, double allUgShare) {
        public static RoleSummary of(JobRole r) {
            Map<String, Double> weights = r.getBranchWeights().entrySet().stream()
                    .sorted(Map.Entry.<com.campusmatch.scoring.Branch, Double>comparingByValue().reversed())
                    .collect(Collectors.toMap(e -> e.getKey().shortName(), Map.Entry::getValue,
                            (a, b) -> a, java.util.LinkedHashMap::new));
            return new RoleSummary(r.getCode(), r.getName(), r.getCategory(), r.getSkills(), weights, r.getAllUgShare());
        }
    }

    public record SearchResponse(String city, String state, double centerLatitude, double centerLongitude,
                                 int radiusKm, RoleSummary role, int openings, double offerLpa,
                                 int collegesFound, List<CampusScore> results, HiringPlan plan,
                                 int listedFound, List<Listing> listed) { }

    /** A campus in range that publishes no placement figures: shown, never scored. */
    public record Listing(long id, String name, String city, double latitude, double longitude, double distanceKm,
                          String institutionType, String programs) { }

    private static final int MAX_LISTED = 300;

    private final CityRepository cities;
    private final CollegeRepository colleges;
    private final BranchStatRepository stats;
    private final JobRoleRepository roles;
    private final ScoringEngine engine;
    private final HiringPlanner planner;

    public SearchService(CityRepository cities, CollegeRepository colleges, BranchStatRepository stats,
                         JobRoleRepository roles, ScoringEngine engine, HiringPlanner planner) {
        this.cities = cities;
        this.colleges = colleges;
        this.stats = stats;
        this.roles = roles;
        this.engine = engine;
        this.planner = planner;
    }

    public SearchResponse search(SearchRequest request) {
        City city = findCity(request.city());
        JobRole role = findRole(request.roleCode());
        int radius = request.radiusKm() == null ? DEFAULT_RADIUS_KM : request.radiusKm();

        double dLat = radius / 111.0;
        double dLng = radius / (111.0 * Math.cos(Math.toRadians(city.getLatitude())));
        List<College> nearby = colleges.findInBox(
                city.getLatitude() - dLat, city.getLatitude() + dLat,
                city.getLongitude() - dLng, city.getLongitude() + dLng);

        Map<Long, List<BranchYear>> statsByCollege = nearby.isEmpty() ? Map.of()
                : stats.findForColleges(nearby.stream().map(College::getId).toList()).stream()
                    .collect(Collectors.groupingBy(s -> s.getCollege().getId(),
                            Collectors.mapping(BranchStat::toBranchYear, Collectors.toList())));

        HiringBrief brief = new HiringBrief(role.getName(), role.getBranchWeights(),
                request.openings(), request.offerLpa(), role.getAllUgShare());

        List<Listing> listed = nearby.stream()
                .filter(c -> !statsByCollege.containsKey(c.getId()))
                .map(c -> new Listing(c.getId(), c.getName(), c.getCity(), c.getLatitude(), c.getLongitude(),
                        Math.round(Stats.distanceKm(city.getLatitude(), city.getLongitude(), c.getLatitude(),
                                c.getLongitude()) * 10) / 10.0, c.getInstitutionType(), c.getPrograms()))
                .filter(l -> l.distanceKm() <= radius)
                .sorted(Comparator.comparingDouble(Listing::distanceKm))
                .toList();

        List<CampusScore> ranked = nearby.stream()
                .filter(c -> statsByCollege.containsKey(c.getId()))
                .map(c -> snapshot(c, city, statsByCollege.getOrDefault(c.getId(), List.of())))
                .filter(s -> s.distanceKm() <= radius)
                .map(s -> engine.score(s, brief))
                .sorted(Comparator.comparing((CampusScore s) -> s.verdict() == Verdict.NO_PIPELINE)
                        .thenComparing(Comparator.comparingInt(CampusScore::score).reversed())
                        .thenComparingDouble(CampusScore::distanceKm))
                .toList();

        return new SearchResponse(city.getName(), city.getState(), city.getLatitude(), city.getLongitude(),
                radius, RoleSummary.of(role), request.openings(), request.offerLpa(), ranked.size(), ranked,
                planner.plan(ranked, request.openings()), listed.size(),
                listed.subList(0, Math.min(MAX_LISTED, listed.size())));
    }

    /** Scores a single college, measuring distance from the centre of its own city. */
    public CampusScore scoreOne(College college, String roleCode, int openings, double offerLpa) {
        JobRole role = findRole(roleCode);
        City city = cities.findByNameIgnoreCase(college.getCity()).orElse(null);
        List<BranchYear> rows = stats.findForCollege(college.getId()).stream().map(BranchStat::toBranchYear).toList();
        return engine.score(snapshot(college, city, rows),
                new HiringBrief(role.getName(), role.getBranchWeights(), openings, offerLpa, role.getAllUgShare()));
    }

    public JobRole findRole(String code) {
        return roles.findByCode(code.trim().toUpperCase())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown role: " + code));
    }

    private City findCity(String name) {
        return cities.findByNameIgnoreCase(name.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "We don't have campus data for " + name.trim() + " yet"));
    }

    private static CampusSnapshot snapshot(College c, City center, List<BranchYear> rows) {
        double distance = center == null ? 0
                : Stats.distanceKm(center.getLatitude(), center.getLongitude(), c.getLatitude(), c.getLongitude());
        return new CampusSnapshot(c.getId(), c.getName(), c.getCity(), c.getLatitude(), c.getLongitude(),
                distance, c.getNaacGrade(), c.getNirfRank(), rows);
    }
}
