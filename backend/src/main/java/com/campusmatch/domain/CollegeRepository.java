package com.campusmatch.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CollegeRepository extends JpaRepository<College, Long> {
    Optional<College> findByCode(String code);

    long countByCodeStartingWith(String prefix);

    @Query("""
            select c.id, c.name, c.city, c.state, c.latitude, c.longitude, c.institutionType, c.programs
            from College c where c.code like :pattern order by c.state, c.city, c.name
            """)
    List<Object[]> findListed(@Param("pattern") String pattern);

    List<College> findAllByOrderByCityAscNameAsc();

    /** Colleges inside a latitude/longitude box. The exact radius is checked afterwards. */
    @Query("""
            select c from College c
            where c.latitude between :minLat and :maxLat
              and c.longitude between :minLng and :maxLng
            """)
    List<College> findInBox(@Param("minLat") double minLat, @Param("maxLat") double maxLat,
                            @Param("minLng") double minLng, @Param("maxLng") double maxLng);

    @Query("select c.city, count(c) from College c group by c.city")
    List<Object[]> countByCity();
}
