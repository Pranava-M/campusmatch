package com.campusmatch.account;

import com.campusmatch.domain.AppUser;
import com.campusmatch.domain.AppUserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Admins review HR verification requests that a work-email domain could not settle. */
@RestController
@RequestMapping("/api/admin/verifications")
@Transactional
public class VerificationAdminController {

    public record Request(long userId, String fullName, String email, boolean personalEmail, String companyName,
                          String jobTitle, String companyWebsite, String linkedinUrl, String note, String status,
                          String method, Instant requestedAt, Instant reviewedAt) {
        static Request of(AppUser u) {
            return new Request(u.getId(), u.getFullName(), u.getEmail(), CompanyCheck.isPersonal(u.getEmail()),
                    u.getCompanyName(), u.getJobTitle(), u.getCompanyWebsite(), u.getLinkedinUrl(), u.getCompanyNote(),
                    u.getCompanyStatus().name(), u.getCompanyMethod() == null ? null : u.getCompanyMethod().name(),
                    u.getCompanyRequestedAt(), u.getCompanyReviewedAt());
        }
    }

    public record Decision(@NotNull Boolean approve, @Size(max = 600) String note) { }

    public record Queue(List<Request> pending, List<Request> recent) { }

    private final AppUserRepository users;
    private final MailService mail;

    public VerificationAdminController(AppUserRepository users, MailService mail) {
        this.users = users;
        this.mail = mail;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Queue list() {
        return new Queue(
                users.findByCompanyStatusOrderByCompanyRequestedAtAsc(AppUser.CompanyStatus.PENDING).stream().map(Request::of).toList(),
                users.findTop20ByCompanyReviewedAtNotNullOrderByCompanyReviewedAtDesc().stream().map(Request::of).toList());
    }

    @PostMapping("/{userId}")
    public Request decide(@PathVariable long userId, @Valid @RequestBody Decision d) {
        AppUser u = users.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No such user"));
        if (u.getCompanyStatus() != AppUser.CompanyStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This request was already settled");
        }
        String note = d.note() == null || d.note().isBlank()
                ? (d.approve() ? "Approved by a CampusMatch admin." : "Not approved. Use your work email or add proof of your role.")
                : d.note().trim();
        u.settleCompanyCheck(d.approve(), AppUser.CompanyMethod.ADMIN, note);
        mail.send(u.getEmail(), d.approve() ? "You're verified on CampusMatch" : "About your CampusMatch verification",
                "Hi %s,\n\n%s\n\n%s\n".formatted(u.getFullName(),
                        d.approve() ? "You are now verified as HR at " + u.getCompanyName() + "." : "We could not verify you as HR at " + u.getCompanyName() + ".",
                        note));
        return Request.of(u);
    }
}
