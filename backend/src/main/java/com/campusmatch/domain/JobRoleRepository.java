package com.campusmatch.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRoleRepository extends JpaRepository<JobRole, Long> {
    Optional<JobRole> findByCode(String code);

    List<JobRole> findAllByOrderByCategoryAscNameAsc();
}
