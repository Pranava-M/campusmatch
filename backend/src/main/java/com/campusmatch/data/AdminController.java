package com.campusmatch.data;

import com.campusmatch.domain.BranchStatRepository;
import com.campusmatch.domain.CollegeRepository;
import java.io.IOException;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

/** Admin-only data management. Access is restricted to ROLE_ADMIN in SecurityConfig. */
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    public record CollegeRowView(long id, String code, String name, String city, String naacGrade,
                                 String nirfRank, int branches, int latestYear) { }

    private final ImportService importer;
    private final CollegeRepository colleges;
    private final BranchStatRepository stats;

    private final DirectoryImporter directory;

    public AdminController(ImportService importer, CollegeRepository colleges, BranchStatRepository stats,
                           DirectoryImporter directory) {
        this.directory = directory;
        this.importer = importer;
        this.colleges = colleges;
        this.stats = stats;
    }

    @GetMapping("/colleges")
    @Transactional(readOnly = true)
    public List<CollegeRowView> colleges() {
        var all = colleges.findAllByOrderByCityAscNameAsc();
        if (all.isEmpty()) return List.of();
        var rows = stats.findForColleges(all.stream().map(c -> c.getId()).toList());
        Map<Long, Integer> latest = rows.stream().collect(Collectors.toMap(s -> s.getCollege().getId(),
                s -> s.getPassingYear(), Integer::max));
        Map<Long, Long> branches = rows.stream().map(s -> Map.entry(s.getCollege().getId(), s.getBranch()))
                .distinct().collect(Collectors.groupingBy(Map.Entry::getKey, Collectors.counting()));
        return all.stream().map(c -> new CollegeRowView(c.getId(), c.getCode(), c.getName(), c.getCity(),
                c.getNaacGrade(), c.getNirfRankLabel(), branches.getOrDefault(c.getId(), 0L).intValue(),
                latest.getOrDefault(c.getId(), 0))).toList();
    }

    /** CSV columns: code,name,city,state,latitude,longitude,naacGrade,nirfRank,nirfRankLabel,institutionType,established,dataNote */
    @PostMapping("/import/colleges")
    public ImportService.ImportResult importColleges(@RequestParam("file") MultipartFile file) {
        return importer.importColleges(read(file));
    }

    /** CSV columns: collegeCode,branch,year,graduating,placed,medianLpa,averageLpa,highestLpa,higherStudies,source */
    @PostMapping("/import/branch-stats")
    public ImportService.ImportResult importBranchStats(@RequestParam("file") MultipartFile file) {
        return importer.importBranchStats(read(file));
    }

    private static List<Csv.Row> read(MultipartFile file) {
        if (file.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The file is empty");
        try {
            return Csv.read(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the file");
        }
    }

    /** Fetches the OpenStreetMap college directory again, in the background. */
    @PostMapping("/directory/import")
    public DirectoryImporter.Status importDirectory() {
        directory.start();
        return directory.status();
    }
}
