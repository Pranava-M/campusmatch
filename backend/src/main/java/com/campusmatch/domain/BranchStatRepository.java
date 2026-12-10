package com.campusmatch.domain;

import com.campusmatch.scoring.Branch;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BranchStatRepository extends JpaRepository<BranchStat, Long> {

    /** All stats for many colleges in one query, to avoid one query per college. */
    @Query("select s from BranchStat s where s.college.id in :ids")
    List<BranchStat> findForColleges(@Param("ids") Collection<Long> ids);

    @Query("select s from BranchStat s where s.college.id = :id order by s.passingYear, s.branch")
    List<BranchStat> findForCollege(@Param("id") Long collegeId);

    Optional<BranchStat> findByCollegeAndBranchAndPassingYear(College college, Branch branch, int passingYear);

    @Query("select max(s.passingYear) from BranchStat s")
    Integer latestYear();
}
