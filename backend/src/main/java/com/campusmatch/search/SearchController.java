package com.campusmatch.search;

import com.campusmatch.domain.BranchStat;
import com.campusmatch.domain.BranchStatRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.scoring.CampusScore;
import com.campusmatch.scoring.Records.BranchYear;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class SearchController {

    public record CollegeInfo(long id, String code, String name, String city, String state,
                              double latitude, double longitude, String naacGrade, Integer nirfRank,
                              String nirfRankLabel, String institutionType, Integer established, String dataNote) {
        static CollegeInfo of(College c) {
            return new CollegeInfo(c.getId(), c.getCode(), c.getName(), c.getCity(), c.getState(),
                    c.getLatitude(), c.getLongitude(), c.getNaacGrade(), c.getNirfRank(), c.getNirfRankLabel(),
                    c.getInstitutionType(), c.getEstablished(), c.getDataNote());
        }
    }

    /** All branches and years for the college, plus the score for the role if one was given. */
    public record CollegeDetail(CollegeInfo college, List<BranchYear> stats, CampusScore score) { }

    private final SearchService search;
    private final CollegeRepository colleges;
    private final BranchStatRepository stats;

    public SearchController(SearchService search, CollegeRepository colleges, BranchStatRepository stats) {
        this.search = search;
        this.colleges = colleges;
        this.stats = stats;
    }

    @PostMapping("/search")
    public SearchService.SearchResponse search(@Valid @RequestBody SearchRequest request) {
        return search.search(request);
    }

    @GetMapping("/colleges/{id}")
    @Transactional(readOnly = true)
    public CollegeDetail college(@PathVariable long id,
                                 @RequestParam(required = false) String roleCode,
                                 @RequestParam(defaultValue = "10") @Min(1) int openings,
                                 @RequestParam(defaultValue = "6.0") @DecimalMin("1.0") double offerLpa) {
        College college = colleges.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "College not found"));
        List<BranchYear> rows = stats.findForCollege(id).stream().map(BranchStat::toBranchYear).toList();
        CampusScore score = roleCode == null || roleCode.isBlank() ? null
                : search.scoreOne(college, roleCode, openings, offerLpa);
        return new CollegeDetail(CollegeInfo.of(college), rows, score);
    }
}
