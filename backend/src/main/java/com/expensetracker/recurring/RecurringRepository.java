package com.expensetracker.recurring;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface RecurringRepository extends JpaRepository<RecurringTransaction, Long> {

    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    Optional<RecurringTransaction> findByIdAndUserId(Long id, Long userId);

    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    Optional<RecurringTransaction> findWithRefsById(Long id);

    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    List<RecurringTransaction> findByUserIdOrderByIdDesc(Long userId);

    @Query("select r.id from RecurringTransaction r where r.active = true and r.nextRunDate is not null "
            + "and r.nextRunDate <= :today and (:userId is null or r.userId = :userId) order by r.id")
    List<Long> findDueIds(@Param("today") LocalDate today, @Param("userId") Long userId);
}
