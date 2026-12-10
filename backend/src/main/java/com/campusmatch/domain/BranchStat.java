package com.campusmatch.domain;

import com.campusmatch.scoring.Branch;
import com.campusmatch.scoring.Records.BranchYear;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

/** Placement numbers of one branch of one college for one passing-out year. */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"college_id", "branch", "passing_year"}))
public class BranchStat {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id")
    private College college;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Branch branch;

    @Column(name = "passing_year", nullable = false)
    private int passingYear;

    private int graduating;
    private int placed;
    private double medianLpa;
    private double averageLpa;
    private double highestLpa;
    private int higherStudies;

    /** Where the numbers came from, e.g. the NIRF filing URL. */
    @Column(length = 500)
    private String source;

    protected BranchStat() { }

    public BranchStat(College college, Branch branch, int passingYear) {
        this.college = college;
        this.branch = branch;
        this.passingYear = passingYear;
    }

    public void setNumbers(int graduating, int placed, double medianLpa, double averageLpa, double highestLpa,
                           int higherStudies, String source) {
        this.higherStudies = higherStudies;
        this.source = source;
        this.graduating = graduating;
        this.placed = placed;
        this.medianLpa = medianLpa;
        this.averageLpa = averageLpa;
        this.highestLpa = highestLpa;
    }

    public BranchYear toBranchYear() {
        return new BranchYear(branch, passingYear, graduating, placed, medianLpa, averageLpa, highestLpa,
                higherStudies, source);
    }

    public Long getId() { return id; }
    public College getCollege() { return college; }
    public Branch getBranch() { return branch; }
    public int getPassingYear() { return passingYear; }
}
