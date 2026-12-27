package com.expensetracker.budget;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CategoryBudgetRepository extends JpaRepository<CategoryBudget, Long> {

    @EntityGraph(attributePaths = "category")
    List<CategoryBudget> findByUserIdAndBudgetYearAndBudgetMonthOrderByIdAsc(Long userId, int year, int month);

    @EntityGraph(attributePaths = "category")
    Optional<CategoryBudget> findByUserIdAndCategoryIdAndBudgetYearAndBudgetMonth(Long userId, Long categoryId, int year, int month);

    Optional<CategoryBudget> findByIdAndUserId(Long id, Long userId);
}
