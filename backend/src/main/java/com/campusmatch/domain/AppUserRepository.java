package com.campusmatch.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AppUserRepository extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);
    List<AppUser> findByCompanyStatusOrderByCompanyRequestedAtAsc(AppUser.CompanyStatus status);
    List<AppUser> findTop20ByCompanyReviewedAtNotNullOrderByCompanyReviewedAtDesc();
}
