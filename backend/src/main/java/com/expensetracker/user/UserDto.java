package com.expensetracker.user;

import java.time.Instant;

public record UserDto(Long id, String name, String email, String currency, String dateFormat, Instant createdAt) {
    public static UserDto from(User u) {
        return new UserDto(u.getId(), u.getName(), u.getEmail(), u.getCurrency(), u.getDateFormat(), u.getCreatedAt());
    }
}
