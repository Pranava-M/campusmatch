package com.campusmatch.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ShortlistRepository extends JpaRepository<ShortlistEntry, Long> {

    @Query("""
            select e from ShortlistEntry e join fetch e.college
            where e.owner.id = :ownerId order by e.updatedAt desc
            """)
    List<ShortlistEntry> findForOwner(@Param("ownerId") Long ownerId);

    @Query("""
            select e from ShortlistEntry e join fetch e.college
            where e.id = :id and e.owner.id = :ownerId
            """)
    Optional<ShortlistEntry> findOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);

    @Query("""
            select e from ShortlistEntry e join fetch e.college
            where e.owner.id = :ownerId and e.college.id = :collegeId and e.roleCode = :roleCode
            """)
    Optional<ShortlistEntry> findExisting(@Param("ownerId") Long ownerId, @Param("collegeId") Long collegeId,
                                          @Param("roleCode") String roleCode);

    @org.springframework.data.jpa.repository.Modifying
    @Query("delete from ShortlistEntry e where e.owner.id = :ownerId")
    void deleteAllForOwner(@Param("ownerId") Long ownerId);
}
