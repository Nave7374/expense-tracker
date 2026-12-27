package com.expensetracker.budget;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MonthlyBudgetRepository extends JpaRepository<MonthlyBudget, Long> {
    Optional<MonthlyBudget> findByUserIdAndBudgetYearAndBudgetMonth(Long userId, int year, int month);

    Optional<MonthlyBudget> findByIdAndUserId(Long id, Long userId);

    List<MonthlyBudget> findByUserId(Long userId);
}
