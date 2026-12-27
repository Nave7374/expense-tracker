package com.expensetracker.savings;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface SavingsGoalRepository extends JpaRepository<SavingsGoal, Long> {

    Optional<SavingsGoal> findByIdAndUserId(Long id, Long userId);

    @Query("select g from SavingsGoal g where g.userId = :userId and (:status is null or g.status = :status) "
            + "order by g.targetDate asc, g.id asc")
    List<SavingsGoal> search(@Param("userId") Long userId, @Param("status") GoalStatus status);

    interface GoalTotal {
        Long getGoalId();

        BigDecimal getTotal();
    }

    @Query("select c.goalId as goalId, sum(c.amount) as total from SavingsGoalContribution c "
            + "where c.userId = :userId group by c.goalId")
    List<GoalTotal> totalsByGoal(@Param("userId") Long userId);
}
