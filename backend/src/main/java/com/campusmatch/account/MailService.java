package com.campusmatch.account;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends the app's emails through the SMTP server set in spring.mail.* (for example Gmail with an app
 * password, Amazon SES or Brevo). With no server set, nothing is sent: the message is written to the log,
 * and verification codes are shown in the app so the project still runs on a laptop.
 */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final String from;

    public MailService(ObjectProvider<JavaMailSender> sender,
                       @Value("${campusmatch.mail.from:CampusMatch <no-reply@campusmatch.dev>}") String from) {
        this.sender = sender;
        this.from = from;
    }

    /** True when an SMTP server is set, so emails really go out. */
    public boolean enabled() {
        return sender.getIfAvailable() != null;
    }

    /** Sends a plain-text email. Returns false if it could not be sent. */
    public boolean send(String to, String subject, String body) {
        JavaMailSender mail = sender.getIfAvailable();
        if (mail == null) {
            log.info("Email not sent (no mail server set) to {}: {}", to, subject);
            return false;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mail.send(message);
            return true;
        } catch (MailException e) {
            log.warn("Could not send email to {}: {}", to, e.getMessage());
            return false;
        }
    }
}
