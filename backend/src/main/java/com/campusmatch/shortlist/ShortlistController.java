package com.campusmatch.shortlist;

import com.campusmatch.data.Csv;
import com.campusmatch.domain.AppUser;
import com.campusmatch.domain.AppUserRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.domain.JobRole;
import com.campusmatch.domain.ShortlistEntry;
import com.campusmatch.domain.ShortlistRepository;
import com.campusmatch.scoring.CampusScore;
import com.campusmatch.search.SearchService;
import com.campusmatch.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** The HR user's follow-up list: campuses they plan to contact, and where each one stands. */
@RestController
@RequestMapping("/api/shortlist")
@Transactional
public class ShortlistController {

    public record AddRequest(@NotNull Long collegeId, @NotBlank String roleCode,
                             @Min(1) int openings, @DecimalMin("1.0") double offerLpa) { }

    /** Fields left out (null) are not changed. */
    public record UpdateRequest(ShortlistEntry.Status status, @Size(max = 2000) String notes, LocalDate driveDate) { }

    public record ShortlistView(long id, long collegeId, String collegeName, String city, String roleCode,
                                String roleName, int openings, double offerLpa, int score, String status,
                                String notes, LocalDate driveDate, Instant updatedAt) {
        static ShortlistView of(ShortlistEntry e) {
            College c = e.getCollege();
            return new ShortlistView(e.getId(), c.getId(), c.getName(), c.getCity(), e.getRoleCode(),
                    e.getRoleName(), e.getOpenings(), e.getOfferLpa(), e.getScore(), e.getStatus().name(),
                    e.getNotes(), e.getDriveDate(), e.getUpdatedAt());
        }
    }

    private final ShortlistRepository shortlist;
    private final CollegeRepository colleges;
    private final AppUserRepository users;
    private final SearchService search;

    public ShortlistController(ShortlistRepository shortlist, CollegeRepository colleges,
                               AppUserRepository users, SearchService search) {
        this.shortlist = shortlist;
        this.colleges = colleges;
        this.users = users;
        this.search = search;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<ShortlistView> list(@AuthenticationPrincipal Jwt jwt) {
        return shortlist.findForOwner(TokenService.userId(jwt)).stream().map(ShortlistView::of).toList();
    }

    /** Adds a campus, or refreshes it if it is already on the list for this role. The score is recomputed here. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ShortlistView add(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody AddRequest request) {
        long userId = TokenService.userId(jwt);
        if (!users.findById(userId).map(AppUser::isEmailVerified).orElse(false)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Verify your email to build a pipeline");
        }
        College college = colleges.findById(request.collegeId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "College not found"));
        JobRole role = search.findRole(request.roleCode());
        CampusScore score = search.scoreOne(college, role.getCode(), request.openings(), request.offerLpa());

        ShortlistEntry entry = shortlist.findExisting(userId, college.getId(), role.getCode())
                .orElseGet(() -> new ShortlistEntry(users.getReferenceById(userId), college,
                        role.getCode(), role.getName()));
        entry.setBrief(request.openings(), request.offerLpa(), score.score());
        return ShortlistView.of(shortlist.save(entry));
    }

    @PatchMapping("/{id}")
    public ShortlistView update(@AuthenticationPrincipal Jwt jwt, @PathVariable long id,
                                @Valid @RequestBody UpdateRequest request) {
        ShortlistEntry entry = owned(jwt, id);
        if (request.status() != null) entry.setStatus(request.status());
        if (request.notes() != null) entry.setNotes(request.notes().isBlank() ? null : request.notes().trim());
        if (request.driveDate() != null) entry.setDriveDate(request.driveDate());
        shortlist.saveAndFlush(entry); // flush so updatedAt is set before we return it
        return ShortlistView.of(entry);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable long id) {
        shortlist.delete(owned(jwt, id));
    }

    @GetMapping("/export")
    @Transactional(readOnly = true)
    public ResponseEntity<String> export(@AuthenticationPrincipal Jwt jwt) {
        StringBuilder csv = new StringBuilder("College,City,Role,Openings,Offer LPA,Score,Status,Drive date,Notes\n");
        for (ShortlistView v : list(jwt)) {
            csv.append(String.join(",", Csv.escape(v.collegeName()), Csv.escape(v.city()), Csv.escape(v.roleName()),
                    String.valueOf(v.openings()), String.valueOf(v.offerLpa()), String.valueOf(v.score()),
                    v.status(), Csv.escape(v.driveDate()), Csv.escape(v.notes()))).append('\n');
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"campus-shortlist.csv\"")
                .contentType(new MediaType("text", "csv"))
                .body(csv.toString());
    }

    private ShortlistEntry owned(Jwt jwt, long id) {
        return shortlist.findOwned(id, TokenService.userId(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Shortlist entry not found"));
    }
}
