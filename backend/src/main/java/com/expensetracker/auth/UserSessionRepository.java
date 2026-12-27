package com.expensetracker.auth;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Optional;

public interface UserSessionRepository extends JpaRepository<UserSession, Long> {

    /** Row lock makes refresh-token rotation atomic when two requests present the same token concurrently. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from UserSession s where s.tokenHash = :hash")
    Optional<UserSession> findByTokenHashForUpdate(@Param("hash") String hash);

    Optional<UserSession> findByTokenHash(String hash);

    @Modifying(clearAutomatically = true)
    @Query("update UserSession s set s.revokedAt = :now where s.userId = :userId and s.revokedAt is null")
    int revokeAll(@Param("userId") Long userId, @Param("now") Instant now);

    @Modifying(clearAutomatically = true)
    @Query("update UserSession s set s.revokedAt = :now where s.userId = :userId and s.revokedAt is null and s.tokenHash <> :keepHash")
    int revokeAllExcept(@Param("userId") Long userId, @Param("keepHash") String keepHash, @Param("now") Instant now);

    @Modifying
    @Query("delete from UserSession s where s.expiresAt < :cutoff")
    int deleteExpiredBefore(@Param("cutoff") Instant cutoff);
}
