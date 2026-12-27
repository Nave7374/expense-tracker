package com.expensetracker.security;

/** The authenticated identity. This is the only trusted source of user ownership (BR-02). */
public record AuthPrincipal(Long userId, String email) {}
