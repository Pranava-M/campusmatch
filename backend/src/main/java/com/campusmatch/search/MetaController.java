package com.campusmatch.search;

import com.campusmatch.domain.CityRepository;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.domain.JobRoleRepository;
import com.campusmatch.scoring.Branch;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lookup lists for the search form. Public, so the landing page can use them too. */
@RestController
@RequestMapping("/api/meta")
public class MetaController {

    public record CityView(String name, String state, double latitude, double longitude, long colleges) { }

    public record BranchView(String code, String shortName, String fullName) { }

    private final CityRepository cities;
    private final CollegeRepository colleges;
    private final JobRoleRepository roles;

    private final com.campusmatch.data.DirectoryImporter directory;

    public MetaController(CityRepository cities, CollegeRepository colleges, JobRoleRepository roles,
                          com.campusmatch.data.DirectoryImporter directory) {
        this.directory = directory;
        this.cities = cities;
        this.colleges = colleges;
        this.roles = roles;
    }

    @GetMapping("/cities")
    public List<CityView> cities() {
        Map<String, Long> counts = new HashMap<>();
        for (Object[] row : colleges.countByCity()) {
            counts.put(((String) row[0]).toLowerCase(), ((Number) row[1]).longValue());
        }
        return cities.findAllByOrderByNameAsc().stream()
                .map(c -> new CityView(c.getName(), c.getState(), c.getLatitude(), c.getLongitude(),
                        counts.getOrDefault(c.getName().toLowerCase(), 0L)))
                .toList();
    }

    /** Progress of the OpenStreetMap college directory, and how many colleges it lists. */
    @GetMapping("/directory")
    public com.campusmatch.data.DirectoryImporter.Status directory() {
        return directory.status();
    }

    @GetMapping("/roles")
    public List<SearchService.RoleSummary> roles() {
        return roles.findAllByOrderByCategoryAscNameAsc().stream().map(SearchService.RoleSummary::of).toList();
    }

    @GetMapping("/branches")
    public List<BranchView> branches() {
        return Arrays.stream(Branch.values())
                .map(b -> new BranchView(b.name(), b.shortName(), b.fullName())).toList();
    }
}
