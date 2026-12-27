package com.expensetracker.budget;

import com.expensetracker.common.Auditable;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "monthly_budgets")
@Getter
@Setter
@NoArgsConstructor
public class MonthlyBudget extends Auditable {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private Long userId;

    @Column(name = "budget_year", nullable = false)
    private int budgetYear;

    @Column(name = "budget_month", nullable = false)
    private int budgetMonth;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;
}
