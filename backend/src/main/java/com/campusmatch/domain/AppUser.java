package com.campusmatch.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "app_user")
public class AppUser {
    public enum Role { HR, ADMIN }

    /** Whether the person is confirmed to work in HR at the company they named. */
    public enum CompanyStatus { NONE, PENDING, VERIFIED, REJECTED }

    /** How a company check was settled: the work email matched the company's website, or an admin reviewed it. */
    public enum CompanyMethod { DOMAIN, ADMIN }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false)
    private String fullName;

    @Column(nullable = false)
    private String companyName;

    @Enumerated(EnumType.STRING)
    @Column(name = "user_role", nullable = false, length = 10)
    private Role role;

    private Instant createdAt = Instant.now();

    @Column(nullable = false)
    private boolean emailVerified;
    @Column(length = 100)
    private String emailCodeHash;
    private Instant emailCodeExpires;
    @Column(nullable = false)
    private int emailCodeAttempts;
    private Instant emailCodeSentAt;

    @Column(length = 120)
    private String jobTitle;
    @Column(length = 30)
    private String phone;
    @Column(length = 200)
    private String companyWebsite;
    @Column(length = 200)
    private String linkedinUrl;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private CompanyStatus companyStatus = CompanyStatus.NONE;
    @Enumerated(EnumType.STRING)
    @Column(length = 12)
    private CompanyMethod companyMethod;
    @Column(length = 1000)
    private String companyNote;
    private Instant companyRequestedAt;
    private Instant companyReviewedAt;

    /** The person's settings as a small JSON object, kept as text. */
    @Column(length = 2000)
    private String preferences;

    protected AppUser() { }

    public AppUser(String email, String passwordHash, String fullName, String companyName, Role role) {
        this.email = email.trim().toLowerCase();
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.companyName = companyName;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getFullName() { return fullName; }
    public String getCompanyName() { return companyName; }
    public Role getRole() { return role; }
    public Instant getCreatedAt() { return createdAt; }

    public boolean isEmailVerified() { return emailVerified; }
    public String getEmailCodeHash() { return emailCodeHash; }
    public Instant getEmailCodeExpires() { return emailCodeExpires; }
    public int getEmailCodeAttempts() { return emailCodeAttempts; }
    public Instant getEmailCodeSentAt() { return emailCodeSentAt; }
    public String getJobTitle() { return jobTitle; }
    public String getPhone() { return phone; }
    public String getCompanyWebsite() { return companyWebsite; }
    public String getLinkedinUrl() { return linkedinUrl; }
    public CompanyStatus getCompanyStatus() { return companyStatus; }
    public CompanyMethod getCompanyMethod() { return companyMethod; }
    public String getCompanyNote() { return companyNote; }
    public Instant getCompanyRequestedAt() { return companyRequestedAt; }
    public Instant getCompanyReviewedAt() { return companyReviewedAt; }
    public String getPreferences() { return preferences; }

    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public void setPhone(String phone) { this.phone = phone; }
    public void setPreferences(String preferences) { this.preferences = preferences; }

    /** Changing the company name means the old company check no longer applies. */
    public void setCompanyName(String companyName) {
        if (!companyName.equals(this.companyName)) {
            this.companyName = companyName;
            if (companyStatus != CompanyStatus.NONE) {
                companyStatus = CompanyStatus.NONE;
                companyMethod = null;
                companyNote = "Company name changed; verify again.";
            }
        }
    }

    public void startEmailCode(String hash, Instant expires) {
        this.emailCodeHash = hash;
        this.emailCodeExpires = expires;
        this.emailCodeAttempts = 0;
        this.emailCodeSentAt = Instant.now();
    }

    public void countEmailAttempt() { this.emailCodeAttempts++; }

    public void confirmEmail() {
        this.emailVerified = true;
        this.emailCodeHash = null;
        this.emailCodeExpires = null;
        this.emailCodeAttempts = 0;
    }

    public void requestCompanyCheck(String website, String linkedin, String note) {
        this.companyWebsite = website;
        this.linkedinUrl = linkedin;
        this.companyNote = note;
        this.companyStatus = CompanyStatus.PENDING;
        this.companyMethod = null;
        this.companyRequestedAt = Instant.now();
        this.companyReviewedAt = null;
    }

    public void settleCompanyCheck(boolean verified, CompanyMethod method, String note) {
        this.companyStatus = verified ? CompanyStatus.VERIFIED : CompanyStatus.REJECTED;
        this.companyMethod = method;
        if (note != null) this.companyNote = note;
        this.companyReviewedAt = Instant.now();
    }
}
