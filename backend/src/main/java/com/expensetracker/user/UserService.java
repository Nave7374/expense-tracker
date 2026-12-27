package com.expensetracker.user;

import com.expensetracker.auth.SessionService;
import com.expensetracker.common.ApiException;
import com.expensetracker.common.ErrorCode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Currency;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class UserService {

    public static final Set<String> DATE_FORMATS = Set.of("dd/MM/yyyy", "MM/dd/yyyy", "yyyy-MM-dd");

    public record UpdateProfileRequest(
            @NotBlank @Size(max = 100) String name,
            @NotBlank @Pattern(regexp = "[A-Z]{3}", message = "must be a 3-letter ISO currency code") String currency,
            @NotBlank String dateFormat) {}

    public record ChangePasswordRequest(
            @NotBlank String currentPassword,
            @NotBlank @Size(min = 8, max = 72, message = "must be 8-72 characters")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d).+$", message = "must contain a letter and a digit") String newPassword) {}

    private final UserRepository users;
    private final PasswordEncoder encoder;
    private final SessionService sessions;

    public UserService(UserRepository users, PasswordEncoder encoder, SessionService sessions) {
        this.users = users;
        this.encoder = encoder;
        this.sessions = sessions;
    }

    public UserDto get(Long userId) {
        return UserDto.from(load(userId));
    }

    @Transactional
    public UserDto update(Long userId, UpdateProfileRequest req) {
        try {
            Currency.getInstance(req.currency());
        } catch (IllegalArgumentException e) {
            throw ApiException.validation("currency", "unknown currency code");
        }
        if (!DATE_FORMATS.contains(req.dateFormat())) {
            throw ApiException.validation("dateFormat", "must be one of " + String.join(", ", DATE_FORMATS));
        }
        User u = load(userId);
        u.setName(req.name().trim());
        u.setCurrency(req.currency());
        u.setDateFormat(req.dateFormat());
        return UserDto.from(users.save(u));
    }

    /** Changes the password and revokes every refresh session except the caller's current one. */
    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest req, String currentRefreshToken) {
        User u = load(userId);
        if (!encoder.matches(req.currentPassword(), u.getPasswordHash())) {
            throw new ApiException(ErrorCode.INVALID_CREDENTIALS, "Current password is incorrect");
        }
        u.setPasswordHash(encoder.encode(req.newPassword()));
        users.save(u);
        sessions.revokeAllExcept(userId, currentRefreshToken);
    }

    private User load(Long userId) {
        return users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
    }
}
