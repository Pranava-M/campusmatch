package com.campusmatch.account;

import com.campusmatch.domain.AppUser;
import com.campusmatch.domain.AppUserRepository;
import com.campusmatch.domain.ShortlistRepository;
import com.campusmatch.security.TokenService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** The signed-in person's own account: profile, settings, email and company verification, password. */
@RestController
@RequestMapping("/api/account")
@Transactional
public class AccountController {

    static final Duration CODE_LIFETIME = Duration.ofMinutes(15);
    static final Duration RESEND_AFTER = Duration.ofSeconds(60);
    static final int MAX_ATTEMPTS = 5;

    public record AccountView(long id, String email, String fullName, String companyName, String role,
                              boolean emailVerified, String jobTitle, String phone, String companyWebsite,
                              String linkedinUrl, String companyStatus, String companyMethod, String companyNote,
                              Instant companyRequestedAt, Instant companyReviewedAt, boolean personalEmail,
                              JsonNode preferences, Instant createdAt, boolean mailEnabled) { }

    public record ProfileUpdate(@Size(min = 1, max = 80) String fullName, @Size(max = 120) String jobTitle,
                                @Size(max = 30) @Pattern(regexp = "^[0-9+()\\- ]*$", message = "can hold digits, spaces, + - ( ) only") String phone,
                                @Size(min = 1, max = 120) String companyName, JsonNode preferences) { }

    public record CodeSent(boolean emailed, String sentTo, String devCode, long resendInSeconds) { }

    public record VerifyRequest(@NotBlank @Pattern(regexp = "^\\d{6}$", message = "is the 6-digit code from the email") String code) { }

    public record CompanyRequest(@NotBlank @Size(max = 200) String companyWebsite, @Size(max = 200) String linkedinUrl,
                                 @NotBlank @Size(max = 120) String jobTitle, @Size(max = 600) String note) { }

    public record PasswordChange(@NotBlank String currentPassword,
                                 @NotBlank @Size(min = 8, max = 72, message = "must be 8 to 72 characters") String newPassword) { }

    public record DeleteRequest(@NotBlank String password) { }

    private final AppUserRepository users;
    private final ShortlistRepository shortlist;
    private final PasswordEncoder passwords;
    private final MailService mail;
    private final ObjectMapper json;
    private final boolean showCodes;
    private final SecureRandom random = new SecureRandom();

    public AccountController(AppUserRepository users, ShortlistRepository shortlist, PasswordEncoder passwords,
                             MailService mail, ObjectMapper json,
                             @Value("${campusmatch.mail.show-codes-without-server:true}") boolean showCodes) {
        this.users = users;
        this.shortlist = shortlist;
        this.passwords = passwords;
        this.mail = mail;
        this.json = json;
        this.showCodes = showCodes;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public AccountView get(@AuthenticationPrincipal Jwt jwt) {
        return view(me(jwt));
    }

    @PatchMapping
    public AccountView update(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ProfileUpdate req) {
        AppUser u = me(jwt);
        if (req.fullName() != null) u.setFullName(req.fullName().trim());
        if (req.jobTitle() != null) u.setJobTitle(blankToNull(req.jobTitle()));
        if (req.phone() != null) u.setPhone(blankToNull(req.phone()));
        if (req.companyName() != null) u.setCompanyName(req.companyName().trim());
        if (req.preferences() != null) {
            if (!req.preferences().isObject()) throw bad("Preferences must be an object");
            String text = req.preferences().toString();
            if (text.length() > 2000) throw bad("Preferences are too long");
            u.setPreferences(text);
        }
        return view(u);
    }

    /** Sends a fresh 6-digit code to the account's email. */
    @PostMapping("/email/send")
    public CodeSent sendCode(@AuthenticationPrincipal Jwt jwt) {
        AppUser u = me(jwt);
        if (u.isEmailVerified()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Your email is already verified");
        boolean server = mail.enabled();
        if (server && u.getEmailCodeSentAt() != null) {
            long wait = RESEND_AFTER.minus(Duration.between(u.getEmailCodeSentAt(), Instant.now())).toSeconds();
            if (wait > 0) return new CodeSent(true, u.getEmail(), null, wait);
        }
        String code = String.format("%06d", random.nextInt(1_000_000));
        u.startEmailCode(passwords.encode(code), Instant.now().plus(CODE_LIFETIME));
        boolean emailed = mail.send(u.getEmail(), "Your CampusMatch code: " + code, """
                Hi %s,

                Your CampusMatch verification code is %s

                It expires in 15 minutes. If you did not create a CampusMatch account, ignore this email.
                """.formatted(u.getFullName(), code));
        return new CodeSent(emailed, u.getEmail(), !emailed && showCodes ? code : null, RESEND_AFTER.toSeconds());
    }

    @PostMapping("/email/verify")
    public AccountView verify(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody VerifyRequest req) {
        AppUser u = me(jwt);
        if (u.isEmailVerified()) return view(u);
        if (u.getEmailCodeHash() == null || u.getEmailCodeExpires() == null || Instant.now().isAfter(u.getEmailCodeExpires())) {
            throw bad("That code has expired. Send a new one.");
        }
        if (u.getEmailCodeAttempts() >= MAX_ATTEMPTS) throw bad("Too many tries. Send a new code.");
        u.countEmailAttempt();
        if (!passwords.matches(req.code(), u.getEmailCodeHash())) {
            int left = MAX_ATTEMPTS - u.getEmailCodeAttempts();
            throw bad(left > 0 ? "That code is not right. " + left + (left == 1 ? " try" : " tries") + " left." : "Too many tries. Send a new code.");
        }
        u.confirmEmail();
        return view(u);
    }

    /**
     * Asks to be confirmed as HR at the named company. A work email on the company's own domain
     * settles it at once; anything else (a personal mailbox, a different domain) waits for an admin.
     */
    @PostMapping("/company")
    public AccountView requestCompany(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody CompanyRequest req) {
        AppUser u = me(jwt);
        if (!u.isEmailVerified()) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Verify your email first");
        if (CompanyCheck.websiteHost(req.companyWebsite()) == null) throw bad("Enter the company's website, like acme.com");
        u.setJobTitle(req.jobTitle().trim());
        u.requestCompanyCheck(req.companyWebsite().trim(), blankToNull(req.linkedinUrl()), blankToNull(req.note()));
        switch (CompanyCheck.check(u.getEmail(), req.companyWebsite())) {
            case VERIFIED_BY_DOMAIN -> u.settleCompanyCheck(true, AppUser.CompanyMethod.DOMAIN,
                    "Your email is on " + CompanyCheck.emailDomain(u.getEmail()) + ", the company's own domain.");
            case NEEDS_REVIEW_PERSONAL_EMAIL -> mailAdmins(u, "uses a personal email address");
            case NEEDS_REVIEW_DOMAIN_MISMATCH -> mailAdmins(u, "has an email domain that does not match the website");
        }
        return view(u);
    }

    @PostMapping("/password")
    public void changePassword(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody PasswordChange req) {
        AppUser u = me(jwt);
        if (!passwords.matches(req.currentPassword(), u.getPasswordHash())) throw bad("Your current password is not right");
        if (req.currentPassword().equals(req.newPassword())) throw bad("Choose a password you have not used here");
        u.setPasswordHash(passwords.encode(req.newPassword()));
        mail.send(u.getEmail(), "Your CampusMatch password was changed",
                "Hi %s,\n\nYour password was just changed. If this was not you, reset it now and contact your admin.\n".formatted(u.getFullName()));
    }

    @PostMapping("/delete")
    public void delete(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody DeleteRequest req) {
        AppUser u = me(jwt);
        if (u.getRole() == AppUser.Role.ADMIN) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Admin accounts cannot be deleted here");
        if (!passwords.matches(req.password(), u.getPasswordHash())) throw bad("Your password is not right");
        shortlist.deleteAllForOwner(u.getId());
        users.delete(u);
    }

    private void mailAdmins(AppUser u, String why) {
        users.findAll().stream().filter(a -> a.getRole() == AppUser.Role.ADMIN).forEach(a -> mail.send(a.getEmail(),
                "CampusMatch: HR verification to review",
                "%s (%s) asked to be verified as %s at %s. The request %s.\nWebsite: %s\nLinkedIn: %s\n\nReview it on the Campus data page."
                        .formatted(u.getFullName(), u.getEmail(), u.getJobTitle(), u.getCompanyName(), why,
                                u.getCompanyWebsite(), u.getLinkedinUrl() == null ? "not given" : u.getLinkedinUrl())));
    }

    AccountView view(AppUser u) {
        JsonNode prefs;
        try {
            prefs = u.getPreferences() == null ? json.createObjectNode() : json.readTree(u.getPreferences());
        } catch (Exception e) {
            prefs = json.createObjectNode();
        }
        return new AccountView(u.getId(), u.getEmail(), u.getFullName(), u.getCompanyName(), u.getRole().name(),
                u.isEmailVerified(), u.getJobTitle(), u.getPhone(), u.getCompanyWebsite(), u.getLinkedinUrl(),
                u.getCompanyStatus().name(), u.getCompanyMethod() == null ? null : u.getCompanyMethod().name(),
                u.getCompanyNote(), u.getCompanyRequestedAt(), u.getCompanyReviewedAt(), CompanyCheck.isPersonal(u.getEmail()),
                prefs, u.getCreatedAt(), mail.enabled());
    }

    private AppUser me(Jwt jwt) {
        return users.findById(TokenService.userId(jwt))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in again"));
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
