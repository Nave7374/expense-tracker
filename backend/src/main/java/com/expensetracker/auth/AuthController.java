package com.expensetracker.auth;

import com.expensetracker.common.ApiException;
import com.expensetracker.common.ErrorCode;
import com.expensetracker.config.AppProperties;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.Instant;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String CSRF_HEADER = "X-Requested-With";

    private final AuthService auth;
    private final AppProperties props;

    public AuthController(AuthService auth, AppProperties props) {
        this.auth = auth;
        this.props = props;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthDtos.AuthResponse> register(@Valid @RequestBody AuthDtos.RegisterRequest req) {
        return respond(HttpStatus.CREATED, auth.register(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.AuthResponse> login(@Valid @RequestBody AuthDtos.LoginRequest req) {
        return respond(HttpStatus.OK, auth.login(req));
    }

    /**
     * The refresh token travels in an HttpOnly cookie, so this endpoint (like logout) demands a custom header.
     * A cross-site form or image request cannot set it, and a cross-origin fetch needs a CORS preflight that only
     * the configured origins pass. Together with SameSite this is the CSRF defence for cookie-authenticated calls.
     */
    @PostMapping("/refresh")
    public ResponseEntity<AuthDtos.AuthResponse> refresh(
            @CookieValue(name = "${app.cookie.name}", required = false) String refresh,
            @RequestHeader(name = CSRF_HEADER, required = false) String requestedWith) {
        requireXhr(requestedWith);
        try {
            return respond(HttpStatus.OK, auth.refresh(refresh));
        } catch (ApiException e) {
            // A dead refresh token should also be cleared in the browser.
            if (e.code() == ErrorCode.UNAUTHENTICATED) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .header(HttpHeaders.SET_COOKIE, clearCookie().toString())
                        .body(null);
            }
            throw e;
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@CookieValue(name = "${app.cookie.name}", required = false) String refresh,
                                       @RequestHeader(name = CSRF_HEADER, required = false) String requestedWith) {
        requireXhr(requestedWith);
        auth.logout(refresh);
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, clearCookie().toString()).build();
    }

    private ResponseEntity<AuthDtos.AuthResponse> respond(HttpStatus status, AuthService.Authenticated a) {
        return ResponseEntity.status(status)
                .header(HttpHeaders.SET_COOKIE, cookie(a.refresh()).toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(a.body());
    }

    private ResponseCookie cookie(SessionService.IssuedToken t) {
        return ResponseCookie.from(props.cookie().name(), t.rawToken())
                .httpOnly(true)
                .secure(props.cookie().secure())
                .sameSite(props.cookie().sameSite())
                .path("/api/auth")
                .maxAge(Duration.between(Instant.now(), t.expiresAt()))
                .build();
    }

    private ResponseCookie clearCookie() {
        return ResponseCookie.from(props.cookie().name(), "")
                .httpOnly(true).secure(props.cookie().secure()).sameSite(props.cookie().sameSite())
                .path("/api/auth").maxAge(0).build();
    }

    private static void requireXhr(String header) {
        if (header == null || header.isBlank()) {
            throw new ApiException(ErrorCode.FORBIDDEN, "Missing required request header");
        }
    }
}
