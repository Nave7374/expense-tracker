package com.expensetracker.payment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface PaymentMethodRepository extends JpaRepository<PaymentMethod, Long> {

    Optional<PaymentMethod> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndNameIgnoreCase(Long userId, String name);

    @Query("select p from PaymentMethod p where p.userId = :userId and (:includeInactive = true or p.active = true) order by lower(p.name)")
    List<PaymentMethod> search(@Param("userId") Long userId, @Param("includeInactive") boolean includeInactive);
}
