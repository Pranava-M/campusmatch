package com.campusmatch.domain;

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
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.Instant;
import java.time.LocalDate;

/** A campus an HR user is following up with for one role, and where that stands. */
@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"owner_id", "college_id", "role_code"}))
public class ShortlistEntry {
    public enum Status { SHORTLISTED, CONTACTED, DRIVE_SCHEDULED, HIRED, DROPPED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private AppUser owner;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "college_id")
    private College college;

    @Column(name = "role_code", nullable = false, length = 40)
    private String roleCode;

    private String roleName;
    private int openings;
    private double offerLpa;
    private int score;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status = Status.SHORTLISTED;

    @Column(length = 2000)
    private String notes;

    private LocalDate driveDate;
    private Instant createdAt = Instant.now();
    private Instant updatedAt = Instant.now();

    protected ShortlistEntry() { }

    public ShortlistEntry(AppUser owner, College college, String roleCode, String roleName) {
        this.owner = owner;
        this.college = college;
        this.roleCode = roleCode;
        this.roleName = roleName;
    }

    @PreUpdate
    void touch() {
        updatedAt = Instant.now();
    }

    public void setBrief(int openings, double offerLpa, int score) {
        this.openings = openings;
        this.offerLpa = offerLpa;
        this.score = score;
    }

    public void setStatus(Status status) { this.status = status; }
    public void setNotes(String notes) { this.notes = notes; }
    public void setDriveDate(LocalDate driveDate) { this.driveDate = driveDate; }

    public Long getId() { return id; }
    public AppUser getOwner() { return owner; }
    public College getCollege() { return college; }
    public String getRoleCode() { return roleCode; }
    public String getRoleName() { return roleName; }
    public int getOpenings() { return openings; }
    public double getOfferLpa() { return offerLpa; }
    public int getScore() { return score; }
    public Status getStatus() { return status; }
    public String getNotes() { return notes; }
    public LocalDate getDriveDate() { return driveDate; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
