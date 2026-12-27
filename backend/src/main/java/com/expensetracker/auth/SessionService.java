package com.expensetracker.auth;

import com.expensetracker.common.ApiException;
import com.expensetracker.common.ErrorCode;
import com.expensetracker.config.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

/** Refresh-token lifecycle: issue, rotate (with reuse detection), revoke. */
@Service
public class SessionService {

    private static final Logger log = LoggerFactory.getLogger(SessionService.class);
    /** A just-rotated token presented again within this window is a benign race (double submit), not theft. */
    private static final Duration ROTATION_GRACE = Duration.ofSeconds(15);

    private final UserSessionRepository sessions;
    private final AppProperties props;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    public SessionService(UserSessionRepository sessions, AppProperties props, Clock clock) {
        this.sessions = sessions;
        this.props = props;
        this.clock = clock;
    }

    public record IssuedToken(String rawToken, Instant expiresAt) {}

    public record Rotated(Long userId, IssuedToken token) {}

    @Transactional
    public IssuedToken issue(Long userId) {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        Instant expires = clock.instant().plus(Duration.ofDays(props.jwt().refreshTokenDays()));
        UserSession s = new UserSession();
        s.setUserId(userId);
        s.setTokenHash(hash(raw));
        s.setExpiresAt(expires);
        sessions.save(s);
        return new IssuedToken(raw, expires);
    }

    /** Validates the presented refresh token, revokes it and issues its replacement. */
    @Transactional(noRollbackFor = ApiException.class)
    public Rotated rotate(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) throw unauthenticated();
        Instant now = clock.instant();
        UserSession s = sessions.findByTokenHashForUpdate(hash(rawToken)).orElseThrow(SessionService::unauthenticated);
        if (s.getRevokedAt() != null) {
            if (Duration.between(s.getRevokedAt(), now).compareTo(ROTATION_GRACE) > 0) {
                // A rotated token is being replayed outside the grace window: assume it was stolen, kill all sessions.
                sessions.revokeAll(s.getUserId(), now);
                log.warn("Refresh token reuse detected; all sessions revoked for userId={}", s.getUserId());
            }
            throw unauthenticated();
        }
        if (!s.getExpiresAt().isAfter(now)) throw unauthenticated();
        s.setRevokedAt(now);
        sessions.save(s);
        return new Rotated(s.getUserId(), issue(s.getUserId()));
    }

    @Transactional
    public void revoke(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        sessions.findByTokenHash(hash(rawToken)).ifPresent(s -> {
            if (s.getRevokedAt() == null) {
                s.setRevokedAt(clock.instant());
                sessions.save(s);
            }
        });
    }

    @Transactional
    public void revokeAllExcept(Long userId, String keepRawToken) {
        Instant now = clock.instant();
        if (keepRawToken == null || keepRawToken.isBlank()) sessions.revokeAll(userId, now);
        else sessions.revokeAllExcept(userId, hash(keepRawToken), now);
    }

    @Scheduled(cron = "0 30 3 * * *", zone = "${app.timezone}")
    @Transactional
    public void purgeExpired() {
        int n = sessions.deleteExpiredBefore(clock.instant().minus(Duration.ofDays(1)));
        if (n > 0) log.info("Purged {} expired sessions", n);
    }

    static String hash(String raw) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(raw.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static ApiException unauthenticated() {
        return new ApiException(ErrorCode.UNAUTHENTICATED, "Session expired. Please sign in again.");
    }
}
