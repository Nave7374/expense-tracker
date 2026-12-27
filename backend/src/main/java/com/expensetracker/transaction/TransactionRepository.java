package com.expensetracker.transaction;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository extends JpaRepository<Transaction, Long>, JpaSpecificationExecutor<Transaction> {

    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    Optional<Transaction> findByIdAndUserId(Long id, Long userId);

    @Override
    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    /** Newest first, inclusive date range. */
    @EntityGraph(attributePaths = {"category", "paymentMethod"})
    List<Transaction> findByUserIdAndTxnDateBetween(Long userId, LocalDate from, LocalDate to, Pageable pageable);

    interface TypeTotal {
        TransactionType getType();

        BigDecimal getTotal();
    }

    interface CategoryTotal {
        Long getCategoryId();

        String getCategoryName();

        BigDecimal getTotal();
    }

    interface MonthTypeTotal {
        Integer getYr();

        Integer getMo();

        TransactionType getType();

        BigDecimal getTotal();
    }

    @Query("select t.type as type, sum(t.amount) as total from Transaction t "
            + "where t.userId = :userId and t.txnDate >= :from and t.txnDate <= :to group by t.type")
    List<TypeTotal> totalsByType(@Param("userId") Long userId, @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select c.id as categoryId, c.name as categoryName, sum(t.amount) as total from Transaction t join t.category c "
            + "where t.userId = :userId and t.type = :type and t.txnDate >= :from and t.txnDate <= :to "
            + "group by c.id, c.name order by sum(t.amount) desc, c.name")
    List<CategoryTotal> totalsByCategory(@Param("userId") Long userId, @Param("type") TransactionType type,
                                         @Param("from") LocalDate from, @Param("to") LocalDate to);

    @Query("select year(t.txnDate) as yr, month(t.txnDate) as mo, t.type as type, sum(t.amount) as total from Transaction t "
            + "where t.userId = :userId and t.txnDate >= :from and t.txnDate <= :to "
            + "group by year(t.txnDate), month(t.txnDate), t.type")
    List<MonthTypeTotal> totalsByMonth(@Param("userId") Long userId, @Param("from") LocalDate from, @Param("to") LocalDate to);
}
