package com.expensetracker.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

/** Typed binding for the {@code app.*} configuration tree. */
@ConfigurationProperties(prefix = "app")
public record AppProperties(String timezone, Jwt jwt, Cookie cookie, Cors cors, Recurring recurring) {

    public record Jwt(String secret, int accessTokenMinutes, int refreshTokenDays) {}

    public record Cookie(String name, boolean secure, String sameSite) {}

    public record Cors(List<String> allowedOrigins) {}

    public record Recurring(String cron, boolean enabled) {}
}
