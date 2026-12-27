package com.expensetracker.recurring;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.List;

public interface RecurringExecutionLogRepository extends JpaRepository<RecurringExecutionLog, Long> {

    boolean existsByRecurringIdAndOccurrenceDate(Long recurringId, LocalDate occurrenceDate);

    List<RecurringExecutionLog> findByRecurringIdOrderByOccurrenceDateAsc(Long recurringId);

    @Query("select max(l.occurrenceDate) from RecurringExecutionLog l where l.recurringId = :id")
    LocalDate maxOccurrence(@Param("id") Long id);
}
