package com.expensetracker.transaction;

import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class TransactionSpecs {
    private TransactionSpecs() {}

    public record Filter(LocalDate from, LocalDate to, TransactionType type, Long categoryId, Long paymentMethodId, String q) {}

    /** Every query is scoped to the owner first; filters are additive. Date bounds are inclusive. */
    public static Specification<Transaction> of(Long userId, Filter f) {
        return (root, query, cb) -> {
            List<jakarta.persistence.criteria.Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("userId"), userId));
            if (f.from() != null) p.add(cb.greaterThanOrEqualTo(root.get("txnDate"), f.from()));
            if (f.to() != null) p.add(cb.lessThanOrEqualTo(root.get("txnDate"), f.to()));
            if (f.type() != null) p.add(cb.equal(root.get("type"), f.type()));
            if (f.categoryId() != null) p.add(cb.equal(root.get("category").get("id"), f.categoryId()));
            if (f.paymentMethodId() != null) p.add(cb.equal(root.get("paymentMethod").get("id"), f.paymentMethodId()));
            if (f.q() != null && !f.q().isBlank()) {
                String like = "%" + escape(f.q().trim().toLowerCase(Locale.ROOT)) + "%";
                p.add(cb.or(
                        cb.like(cb.lower(cb.coalesce(root.<String>get("description"), "")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.<String>get("notes"), "")), like, '\\')));
            }
            return cb.and(p.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }

    private static String escape(String s) {
        return s.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
