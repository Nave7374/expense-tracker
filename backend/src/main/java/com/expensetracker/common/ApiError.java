package com.expensetracker.common;

import java.time.Instant;
import java.util.List;

public record ApiError(Instant timestamp, int status, String code, String message, String requestId,
                       List<FieldError> fieldErrors) {

    public record FieldError(String field, String message) {}

    public static ApiError of(ErrorCode code, String message, List<FieldError> fieldErrors) {
        return new ApiError(Instant.now(), code.status().value(), code.name(), message,
                RequestIdFilter.currentRequestId(), fieldErrors == null ? List.of() : fieldErrors);
    }
}
