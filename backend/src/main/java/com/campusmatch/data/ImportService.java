package com.campusmatch.data;

import com.campusmatch.data.DemoDataset.CollegeRow;
import com.campusmatch.data.DemoDataset.StatRow;
import com.campusmatch.domain.BranchStat;
import com.campusmatch.domain.BranchStatRepository;
import com.campusmatch.domain.City;
import com.campusmatch.domain.CityRepository;
import com.campusmatch.domain.College;
import com.campusmatch.domain.CollegeRepository;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Creates or updates colleges and their branch statistics. Used by both the
 * startup seeder and the admin CSV upload. Rows with problems are skipped and
 * reported; the other rows are still saved.
 */
@Service
public class ImportService {

    public record ImportResult(int rowsRead, int created, int updated, List<String> errors) { }

    private final CityRepository cities;
    private final CollegeRepository colleges;
    private final BranchStatRepository stats;

    public ImportService(CityRepository cities, CollegeRepository colleges, BranchStatRepository stats) {
        this.cities = cities;
        this.colleges = colleges;
        this.stats = stats;
    }

    @Transactional
    public ImportResult importColleges(List<Csv.Row> rows) {
        int created = 0, updated = 0;
        List<String> errors = new ArrayList<>();
        for (Csv.Row row : rows) {
            try {
                if (upsertCollege(DemoDataset.college(row))) created++;
                else updated++;
            } catch (RuntimeException e) {
                errors.add(message(row, e));
            }
        }
        return new ImportResult(rows.size(), created, updated, errors);
    }

    @Transactional
    public ImportResult importBranchStats(List<Csv.Row> rows) {
        int created = 0, updated = 0;
        List<String> errors = new ArrayList<>();
        Map<String, College> cache = new HashMap<>();
        for (Csv.Row row : rows) {
            try {
                if (upsertStat(DemoDataset.stat(row), cache)) created++;
                else updated++;
            } catch (RuntimeException e) {
                errors.add(message(row, e));
            }
        }
        return new ImportResult(rows.size(), created, updated, errors);
    }

    /** @return true if a new college was created */
    @Transactional
    public boolean upsertCollege(CollegeRow r) {
        ensureCity(r.city(), r.state(), r.latitude(), r.longitude());
        College existing = colleges.findByCode(r.code()).orElse(null);
        if (existing != null) {
            existing.update(r.name(), r.city(), r.state(), r.latitude(), r.longitude(), r.naacGrade(),
                    r.nirfRank(), r.nirfRankLabel(), r.institutionType(), r.established(), r.dataNote());
            return false;
        }
        colleges.save(new College(r.code(), r.name(), r.city(), r.state(), r.latitude(), r.longitude(),
                r.naacGrade(), r.nirfRank(), r.nirfRankLabel(), r.institutionType(), r.established(), r.dataNote()));
        return true;
    }

    /** @return true if a new row was created */
    @Transactional
    public boolean upsertStat(StatRow r, Map<String, College> cache) {
        College college = cache.computeIfAbsent(r.collegeCode(), code -> colleges.findByCode(code)
                .orElseThrow(() -> new IllegalArgumentException("unknown college code " + code
                        + ". Import the college first.")));
        BranchStat stat = stats.findByCollegeAndBranchAndPassingYear(college, r.branch(), r.year()).orElse(null);
        boolean created = stat == null;
        if (created) stat = new BranchStat(college, r.branch(), r.year());
        stat.setNumbers(r.graduating(), r.placed(), r.medianLpa(), r.averageLpa(), r.highestLpa(),
                r.higherStudies(), r.source());
        stats.save(stat);
        return created;
    }

    /** A college in a new city also creates the city, centred on that college. */
    private void ensureCity(String name, String state, double lat, double lng) {
        if (cities.findByNameIgnoreCase(name).isEmpty()) {
            cities.save(new City(name, state, lat, lng));
        }
    }

    private static String message(Csv.Row row, RuntimeException e) {
        String m = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
        return m.startsWith("line ") ? m : "line " + row.line() + ": " + m;
    }
}
