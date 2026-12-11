package com.campusmatch.data;

import com.campusmatch.domain.AppUser;
import com.campusmatch.domain.AppUserRepository;
import com.campusmatch.domain.City;
import com.campusmatch.domain.CityRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import com.campusmatch.domain.JobRole;
import com.campusmatch.domain.JobRoleRepository;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Fills an empty database with a dataset and two demo accounts.
 * campusmatch.dataset picks the data: "real" (NIRF 2025, default) or "demo" (fictional).
 * Turn seeding off with campusmatch.seed-demo-data=false.
 */
@Component
@ConditionalOnProperty(name = "campusmatch.seed-demo-data", havingValue = "true", matchIfMissing = true)
public class DataSeeder implements ApplicationRunner {
    public static final String DEMO_HR_EMAIL = "hr@demo.campusmatch.dev";
    public static final String DEMO_HR_PASSWORD = "Demo@1234";
    public static final String DEMO_ADMIN_EMAIL = "admin@demo.campusmatch.dev";
    public static final String DEMO_ADMIN_PASSWORD = "Admin@1234";

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);

    private final CityRepository cities;
    private final CollegeRepository colleges;
    private final JobRoleRepository roles;
    private final AppUserRepository users;
    private final ImportService importer;
    private final PasswordEncoder passwordEncoder;
    private final String dataset;

    public DataSeeder(CityRepository cities, CollegeRepository colleges, JobRoleRepository roles,
                      AppUserRepository users, ImportService importer, PasswordEncoder passwordEncoder,
                      @Value("${campusmatch.dataset:real}") String dataset) {
        this.dataset = dataset;
        this.cities = cities;
        this.colleges = colleges;
        this.roles = roles;
        this.users = users;
        this.importer = importer;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        // New roles and places in the CSV files are added to an existing database too
        Set<String> knownRoles = new HashSet<>();
        roles.findAll().forEach(r -> knownRoles.add(r.getCode()));
        DemoDataset.roles().stream().filter(r -> !knownRoles.contains(r.code())).forEach(r -> roles.save(
                new JobRole(r.code(), r.name(), r.category(), r.skills(), r.branchWeights(), r.allUgShare())));
        Set<String> knownCities = new HashSet<>();
        cities.findAll().forEach(c -> knownCities.add(c.getName().toLowerCase(Locale.ROOT)));
        List<City> newCities = DemoDataset.cities(dataset).stream()
                .filter(c -> knownCities.add(c.name().toLowerCase(Locale.ROOT)))
                .map(c -> new City(c.name(), c.state(), c.latitude(), c.longitude()))
                .toList();
        cities.saveAll(newCities);
        // Upserts by college code, so new or corrected rows in the CSV files reach an existing
        // database on the next start. Colleges added through the admin import are left alone.
        DemoDataset.colleges(dataset).forEach(importer::upsertCollege);
        Map<String, College> cache = new HashMap<>();
        DemoDataset.branchStats(dataset).forEach(s -> importer.upsertStat(s, cache));
        log.info("Loaded the \"{}\" dataset: {} colleges in the database", dataset, colleges.count());
        if (!users.existsByEmailIgnoreCase(DEMO_HR_EMAIL)) {
            users.save(new AppUser(DEMO_HR_EMAIL, passwordEncoder.encode(DEMO_HR_PASSWORD),
                    "Priya Raman", "Demo Tech Pvt Ltd", AppUser.Role.HR));
            users.save(new AppUser(DEMO_ADMIN_EMAIL, passwordEncoder.encode(DEMO_ADMIN_PASSWORD),
                    "Data Admin", "CampusMatch", AppUser.Role.ADMIN));
            log.info("Demo accounts: {} / {} and {} / {}", DEMO_HR_EMAIL, DEMO_HR_PASSWORD,
                    DEMO_ADMIN_EMAIL, DEMO_ADMIN_PASSWORD);
        }
        // The demo accounts skip email and company checks, so the demo opens straight into the app.
        for (String email : List.of(DEMO_HR_EMAIL, DEMO_ADMIN_EMAIL)) {
            users.findByEmailIgnoreCase(email).ifPresent(u -> {
                boolean changed = false;
                if (!u.isEmailVerified()) { u.confirmEmail(); changed = true; }
                if (u.getCompanyStatus() != AppUser.CompanyStatus.VERIFIED) {
                    if (u.getJobTitle() == null) u.setJobTitle(u.getRole() == AppUser.Role.ADMIN ? "Data admin" : "Campus hiring lead");
                    u.settleCompanyCheck(true, AppUser.CompanyMethod.ADMIN, "Demo account.");
                    changed = true;
                }
                if (changed) users.save(u);
            });
        }
    }
}
