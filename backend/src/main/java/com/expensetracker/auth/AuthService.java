package com.expensetracker.auth;

import com.expensetracker.category.CategoryService;
import com.expensetracker.common.ApiException;
import com.expensetracker.common.ErrorCode;
import com.expensetracker.payment.PaymentMethodService;
import com.expensetracker.security.JwtService;
import com.expensetracker.user.User;
import com.expensetracker.user.UserDto;
import com.expensetracker.user.UserRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
public class AuthService {

    /** Result of any successful authentication: response body + the raw refresh token for the cookie. */
    public record Authenticated(AuthDtos.AuthResponse body, SessionService.IssuedToken refresh) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final SessionService sessions;
    private final CategoryService categories;
    private final PaymentMethodService paymentMethods;
    /** Used to burn comparable CPU time for unknown e-mails so login timing does not reveal registered accounts. */
    private final String dummyHash;

    public AuthService(UserRepository users, PasswordEncoder encoder, JwtService jwt, SessionService sessions,
                       CategoryService categories, PaymentMethodService paymentMethods) {
        this.users = users;
        this.encoder = encoder;
        this.jwt = jwt;
        this.sessions = sessions;
        this.categories = categories;
        this.paymentMethods = paymentMethods;
        this.dummyHash = encoder.encode("not-a-real-password-1");
    }

    @Transactional
    public Authenticated register(AuthDtos.RegisterRequest req) {
        String email = normalise(req.email());
        if (users.existsByEmail(email)) throw emailTaken();
        User u = new User();
        u.setName(req.name().trim());
        u.setEmail(email);
        u.setPasswordHash(encoder.encode(req.password()));
        try {
            u = users.saveAndFlush(u);
        } catch (DataIntegrityViolationException e) {
            throw emailTaken();   // lost a race with a concurrent registration
        }
        categories.seedDefaults(u.getId());
        paymentMethods.seedDefaults(u.getId());
        return authenticated(u);
    }

    @Transactional
    public Authenticated login(AuthDtos.LoginRequest req) {
        User u = users.findByEmail(normalise(req.email())).orElse(null);
        boolean ok = encoder.matches(req.password(), u == null ? dummyHash : u.getPasswordHash());
        if (u == null || !ok) throw new ApiException(ErrorCode.INVALID_CREDENTIALS, "Invalid email or password");
        return authenticated(u);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Authenticated refresh(String rawRefreshToken) {
        SessionService.Rotated r = sessions.rotate(rawRefreshToken);
        User u = users.findById(r.userId()).orElseThrow(() -> new ApiException(ErrorCode.UNAUTHENTICATED, "Session expired. Please sign in again."));
        return new Authenticated(body(u), r.token());
    }

    public void logout(String rawRefreshToken) {
        sessions.revoke(rawRefreshToken);
    }

    private Authenticated authenticated(User u) {
        return new Authenticated(body(u), sessions.issue(u.getId()));
    }

    private AuthDtos.AuthResponse body(User u) {
        return new AuthDtos.AuthResponse(jwt.issueAccessToken(u.getId(), u.getEmail()), "Bearer",
                jwt.accessTtlSeconds(), UserDto.from(u));
    }

    private static String normalise(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    private static ApiException emailTaken() {
        return new ApiException(ErrorCode.EMAIL_ALREADY_REGISTERED, "An account with this email already exists");
    }
}
