package com.expensetracker.savings;

import com.expensetracker.common.ApiException;
import com.expensetracker.common.Money;
import com.expensetracker.savings.SavingsDtos.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Transactional(readOnly = true)
public class SavingsService {

    private final SavingsGoalRepository goals;
    private final SavingsGoalContributionRepository contributions;
    private final Clock clock;

    public SavingsService(SavingsGoalRepository goals, SavingsGoalContributionRepository contributions, Clock clock) {
        this.goals = goals;
        this.contributions = contributions;
        this.clock = clock;
    }

    public List<GoalResponse> list(Long userId, GoalStatus status) {
        Map<Long, BigDecimal> saved = new HashMap<>();
        goals.totalsByGoal(userId).forEach(t -> saved.put(t.getGoalId(), t.getTotal()));
        return goals.search(userId, status).stream().map(g -> toResponse(g, Money.orZero(saved.get(g.getId())))).toList();
    }

    @Transactional
    public GoalResponse create(Long userId, GoalRequest req) {
        if (req.targetDate().isBefore(LocalDate.now(clock))) {
            throw ApiException.validation("targetDate", "must not be in the past");
        }
        SavingsGoal g = new SavingsGoal();
        g.setUserId(userId);
        apply(g, req);
        return toResponse(goals.save(g), Money.ZERO);
    }

    @Transactional
    public GoalResponse update(Long userId, Long id, GoalRequest req) {
        SavingsGoal g = owned(userId, id);
        apply(g, req);
        return toResponse(g, Money.orZero(contributions.sumForGoal(id, userId)));
    }

    @Transactional
    public GoalResponse setStatus(Long userId, Long id, GoalStatus status) {
        SavingsGoal g = owned(userId, id);
        g.setStatus(status);
        return toResponse(g, Money.orZero(contributions.sumForGoal(id, userId)));
    }

    public List<ContributionResponse> listContributions(Long userId, Long goalId) {
        owned(userId, goalId);
        return contributions.findByGoalIdAndUserIdOrderByContributionDateDescIdDesc(goalId, userId).stream()
                .map(ContributionResponse::from).toList();
    }

    @Transactional
    public ContributionResponse contribute(Long userId, Long goalId, ContributionRequest req) {
        SavingsGoal g = owned(userId, goalId);
        if (g.getStatus() != GoalStatus.ACTIVE) {
            throw ApiException.validation("status", "contributions are only accepted while the goal is active");
        }
        SavingsGoalContribution c = new SavingsGoalContribution();
        c.setUserId(userId);
        c.setGoalId(goalId);
        c.setAmount(req.amount());
        c.setContributionDate(req.contributionDate());
        c.setNotes(req.notes() == null || req.notes().isBlank() ? null : req.notes().trim());
        return ContributionResponse.from(contributions.save(c));
    }

    @Transactional
    public void deleteContribution(Long userId, Long goalId, Long contributionId) {
        owned(userId, goalId);
        contributions.delete(contributions.findByIdAndGoalIdAndUserId(contributionId, goalId, userId)
                .orElseThrow(() -> ApiException.notFound("Contribution")));
    }

    private SavingsGoal owned(Long userId, Long id) {
        return goals.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Savings goal"));
    }

    private static void apply(SavingsGoal g, GoalRequest req) {
        g.setName(req.name().trim());
        g.setTargetAmount(req.targetAmount());
        g.setTargetDate(req.targetDate());
    }

    private static GoalResponse toResponse(SavingsGoal g, BigDecimal saved) {
        BigDecimal remaining = g.getTargetAmount().subtract(saved).max(BigDecimal.ZERO).setScale(2);
        BigDecimal progress = Money.percent(saved, g.getTargetAmount()).min(BigDecimal.valueOf(100).setScale(1));
        return new GoalResponse(g.getId(), g.getName(), g.getTargetAmount(), g.getTargetDate(), g.getStatus(),
                saved, remaining, progress, g.getCreatedAt());
    }
}
