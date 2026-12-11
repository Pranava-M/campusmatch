package com.campusmatch.data;

import com.campusmatch.domain.AppUser;
import com.campusmatch.domain.AppUserRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.domain.ShortlistEntry;
import com.campusmatch.domain.ShortlistRepository;
import com.campusmatch.search.SearchService;
import com.campusmatch.scoring.CampusScore;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Gives the demo HR account a sample hiring pipeline, so the dashboard, board and drive planner have
 * something to show on first sign-in. Runs only while that account's pipeline is empty, so anything the
 * user changes is kept. Scores are worked out by the same engine as a real search.
 */
@Component
public class DemoPipelineSeeder {

    private static final Logger log = LoggerFactory.getLogger(DemoPipelineSeeder.class);

    private record Sample(String code, String role, int openings, double offer,
                          ShortlistEntry.Status status, Integer daysUntilDrive, String notes) { }

    private static final List<Sample> SAMPLES = List.of(
            new Sample("CBE-PSGCT", "BACKEND_JAVA", 12, 8.0, ShortlistEntry.Status.DRIVE_SCHEDULED, 9,
                    "Placement officer confirmed the auditorium for the pre-placement talk."),
            new Sample("CBE-SKCET", "BACKEND_JAVA", 10, 8.0, ShortlistEntry.Status.DRIVE_SCHEDULED, 10, null),
            new Sample("CBE-AMRITA", "DATA_SCIENTIST", 4, 11.0, ShortlistEntry.Status.CONTACTED, null,
                    "Waiting for the list of eligible AI&DS students."),
            new Sample("CBE-KCT", "FRONTEND", 6, 6.5, ShortlistEntry.Status.CONTACTED, null, null),
            new Sample("CBE-CIT", "BACKEND_JAVA", 8, 8.0, ShortlistEntry.Status.SHORTLISTED, null, null),
            new Sample("CHE-SSN", "FRONTEND", 8, 7.0, ShortlistEntry.Status.SHORTLISTED, null, null),
            new Sample("CHE-ANNA", "DATA_SCIENTIST", 5, 12.0, ShortlistEntry.Status.HIRED, -12,
                    "5 offers made, 4 accepted."),
            new Sample("CBE-KITS", "GET_MANUFACTURING", 15, 4.5, ShortlistEntry.Status.SHORTLISTED, null, null),
            new Sample("HYD-CBIT", "BACKEND_JAVA", 10, 9.0, ShortlistEntry.Status.DROPPED, null,
                    "Dates clash with their exam schedule this semester."));

    private final AppUserRepository users;
    private final CollegeRepository colleges;
    private final ShortlistRepository shortlist;
    private final SearchService search;
    private final boolean enabled;

    public DemoPipelineSeeder(AppUserRepository users, CollegeRepository colleges, ShortlistRepository shortlist,
                              SearchService search, @Value("${campusmatch.demo-pipeline:true}") boolean enabled) {
        this.users = users;
        this.colleges = colleges;
        this.shortlist = shortlist;
        this.search = search;
        this.enabled = enabled;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Order(10)
    @Transactional
    public void seed() {
        if (!enabled) return;
        Optional<AppUser> hr = users.findByEmailIgnoreCase(DataSeeder.DEMO_HR_EMAIL);
        if (hr.isEmpty() || !shortlist.findForOwner(hr.get().getId()).isEmpty()) return;

        int added = 0;
        for (Sample s : SAMPLES) {
            Optional<College> college = colleges.findByCode(s.code());
            if (college.isEmpty()) continue;
            try {
                var role = search.findRole(s.role());
                CampusScore score = search.scoreOne(college.get(), role.getCode(), s.openings(), s.offer());
                ShortlistEntry e = new ShortlistEntry(hr.get(), college.get(), role.getCode(), role.getName());
                e.setBrief(s.openings(), s.offer(), score.score());
                e.setStatus(s.status());
                e.setNotes(s.notes());
                if (s.daysUntilDrive() != null) e.setDriveDate(LocalDate.now().plusDays(s.daysUntilDrive()));
                shortlist.save(e);
                added++;
            } catch (RuntimeException ex) {
                log.debug("Skipped demo pipeline entry {}: {}", s.code(), ex.getMessage());
            }
        }
        if (added > 0) log.info("Gave the demo HR account a sample pipeline of {} campuses", added);
    }
}
