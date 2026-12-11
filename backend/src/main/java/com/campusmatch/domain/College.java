package com.campusmatch.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class College {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Short unique code used in CSV files, e.g. COI01. */
    @Column(nullable = false, unique = true, length = 20)
    private String code;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String city;

    private String state;
    private double latitude;
    private double longitude;
    private String naacGrade;
    private Integer nirfRank;
    /** As shown to users, e.g. "67" or "101-150". */
    private String nirfRankLabel;
    private String institutionType;
    private Integer established;

    /** Caveats about this college's data, e.g. "The filing covers all campuses". */
    @Column(length = 500)
    private String dataNote;

    protected College() { }

    public College(String code, String name, String city, String state, double latitude, double longitude,
                   String naacGrade, Integer nirfRank, String nirfRankLabel, String institutionType,
                   Integer established, String dataNote) {
        this.code = code;
        update(name, city, state, latitude, longitude, naacGrade, nirfRank, nirfRankLabel, institutionType,
                established, dataNote);
    }

    public void update(String name, String city, String state, double latitude, double longitude,
                       String naacGrade, Integer nirfRank, String nirfRankLabel, String institutionType,
                       Integer established, String dataNote) {
        this.nirfRankLabel = nirfRankLabel;
        this.dataNote = dataNote;
        this.name = name;
        this.city = city;
        this.state = state;
        this.latitude = latitude;
        this.longitude = longitude;
        this.naacGrade = naacGrade;
        this.nirfRank = nirfRank;
        this.institutionType = institutionType;
        this.established = established;
    }

    public Long getId() { return id; }
    public String getCode() { return code; }
    public String getName() { return name; }
    public String getCity() { return city; }
    public String getState() { return state; }
    public double getLatitude() { return latitude; }
    public double getLongitude() { return longitude; }
    public String getNaacGrade() { return naacGrade; }
    public Integer getNirfRank() { return nirfRank; }
    public String getInstitutionType() { return institutionType; }
    public Integer getEstablished() { return established; }
    public String getNirfRankLabel() { return nirfRankLabel; }
    /** Programmes the college is approved for, separated by "; " (AICTE directory only). */
    @Column(length = 300)
    private String programs;

    public String getPrograms() { return programs; }
    public void setPrograms(String programs) { this.programs = programs; }

    public String getDataNote() { return dataNote; }
}
