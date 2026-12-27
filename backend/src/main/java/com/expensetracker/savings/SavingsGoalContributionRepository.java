package com.expensetracker.savings;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface SavingsGoalContributionRepository extends JpaRepository<SavingsGoalContribution, Long> {

    List<SavingsGoalContribution> findByGoalIdAndUserIdOrderByContributionDateDescIdDesc(Long goalId, Long userId);

    Optional<SavingsGoalContribution> findByIdAndGoalIdAndUserId(Long id, Long goalId, Long userId);

    @Query("select sum(c.amount) from SavingsGoalContribution c where c.goalId = :goalId and c.userId = :userId")
    BigDecimal sumForGoal(@Param("goalId") Long goalId, @Param("userId") Long userId);
}
