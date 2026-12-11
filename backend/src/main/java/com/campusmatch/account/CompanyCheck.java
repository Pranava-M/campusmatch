package com.campusmatch.account;

import java.net.URI;
import java.util.Locale;
import java.util.Set;

/**
 * Decides whether a work email proves the person works at the company whose website they gave.
 * A personal mailbox (Gmail, Outlook and the like) proves nothing, so it always goes to an admin.
 */
public final class CompanyCheck {

    static final Set<String> PERSONAL_DOMAINS = Set.of(
            "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.in", "yahoo.in", "outlook.com", "hotmail.com",
            "live.com", "msn.com", "icloud.com", "me.com", "aol.com", "proton.me", "protonmail.com", "zoho.com",
            "zohomail.in", "rediffmail.com", "yandex.com", "gmx.com", "mail.com", "tutanota.com");

    public enum Outcome { VERIFIED_BY_DOMAIN, NEEDS_REVIEW_PERSONAL_EMAIL, NEEDS_REVIEW_DOMAIN_MISMATCH }

    private CompanyCheck() { }

    public static String emailDomain(String email) {
        int at = email.lastIndexOf('@');
        return at < 0 ? "" : email.substring(at + 1).trim().toLowerCase(Locale.ROOT);
    }

    public static boolean isPersonal(String email) {
        return PERSONAL_DOMAINS.contains(emailDomain(email));
    }

    /** "https://www.Acme.co.in/careers" -> "acme.co.in"; null if it is not a web address. */
    public static String websiteHost(String website) {
        if (website == null || website.isBlank()) return null;
        String w = website.trim();
        if (!w.matches("(?i)^https?://.*")) w = "https://" + w;
        try {
            String host = URI.create(w).getHost();
            if (host == null || !host.contains(".")) return null;
            host = host.toLowerCase(Locale.ROOT);
            return host.startsWith("www.") ? host.substring(4) : host;
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    public static Outcome check(String email, String website) {
        if (isPersonal(email)) return Outcome.NEEDS_REVIEW_PERSONAL_EMAIL;
        String domain = emailDomain(email);
        String host = websiteHost(website);
        if (host != null && (domain.equals(host) || domain.endsWith("." + host) || host.endsWith("." + domain))) {
            return Outcome.VERIFIED_BY_DOMAIN;
        }
        return Outcome.NEEDS_REVIEW_DOMAIN_MISMATCH;
    }
}
