package com.campusmatch.security;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "campusmatch.jwt")
public record JwtProperties(String secret, Duration ttl) {
    public JwtProperties {
        if (secret == null || secret.length() < 32) {
            throw new IllegalStateException("campusmatch.jwt.secret must be at least 32 characters");
        }
        if (ttl == null) ttl = Duration.ofHours(8);
    }
}
