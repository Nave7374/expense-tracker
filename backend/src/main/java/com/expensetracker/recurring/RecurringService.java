package com.expensetracker.recurring;

import com.expensetracker.category.Category;
import com.expensetracker.category.CategoryService;
import com.expensetracker.common.ApiException;
import com.expensetracker.payment.PaymentMethod;
import com.expensetracker.payment.PaymentMethodService;
import com.expensetracker.recurring.RecurringDtos.Request;
import com.expensetracker.recurring.RecurringDtos.Response;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.function.Supplier;

@Service
public class RecurringService {

    private static final Logger log = LoggerFactory.getLogger(RecurringService.class);
    /** Upper bound of catch-up occurrences generated per schedule per run; the remainder continues next run. */
    private static final int MAX_CATCH_UP = 400;

    private final RecurringRepository repo;
    private final RecurringExecutionLogRepository logs;
    private final RecurringExecutor executor;
    private final CategoryService categories;
    private final PaymentMethodService paymentMethods;
    private final Clock clock;

    public RecurringService(RecurringRepository repo, RecurringExecutionLogRepository logs, RecurringExecutor executor,
                            CategoryService categories, PaymentMethodService paymentMethods, Clock clock) {
        this.repo = repo;
        this.logs = logs;
        this.executor = executor;
        this.categories = categories;
        this.paymentMethods = paymentMethods;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<Response> list(Long userId) {
        return repo.findByUserIdOrderByIdDesc(userId).stream().map(Response::from).toList();
    }

    @Transactional
    public Response create(Long userId, Request req) {
        RecurringTransaction r = new RecurringTransaction();
        r.setUserId(userId);
        apply(userId, r, req, true);
        r.setNextRunDate(r.getStartDate());
        return Response.from(repo.save(r));
    }

    @Transactional
    public Response update(Long userId, Long id, Request req) {
        RecurringTransaction r = owned(userId, id);
        apply(userId, r, req, false);
        r.setNextRunDate(computeNext(r, null));
        return Response.from(r);
    }

    @Transactional
    public Response pause(Long userId, Long id) {
        RecurringTransaction r = owned(userId, id);
        r.setActive(false);
        return Response.from(r);
    }

    /** Resuming skips occurrences missed while paused; it continues from today's schedule. */
    @Transactional
    public Response resume(Long userId, Long id) {
        RecurringTransaction r = owned(userId, id);
        r.setActive(true);
        r.setNextRunDate(computeNext(r, LocalDate.now(clock)));
        return Response.from(r);
    }

    @Transactional
    public void delete(Long userId, Long id) {
        repo.delete(owned(userId, id));   // generated transactions stay (FK is ON DELETE SET NULL)
    }

    /**
     * Generates every due occurrence up to {@code today}. Deliberately not transactional: each occurrence commits in
     * its own transaction (see {@link RecurringExecutor}), so one failure never blocks the rest.
     *
     * @param userId restrict to one user, or null for all users (scheduled job)
     * @return number of transactions created
     */
    public int processDue(Long userId, LocalDate today) {
        int created = 0;
        for (Long id : repo.findDueIds(today, userId)) {
            for (int i = 0; i < MAX_CATCH_UP; i++) {
                RecurringExecutor.Outcome outcome;
                try {
                    outcome = executor.executeNext(id, today);
                } catch (DataIntegrityViolationException e) {
                    // Another instance executed this occurrence first. Its commit advanced the schedule.
                    log.info("Recurring {} occurrence already executed elsewhere", id);
                    break;
                } catch (RuntimeException e) {
                    log.error("Recurring {} failed: {}", id, e.getClass().getSimpleName());
                    break;
                }
                if (outcome == RecurringExecutor.Outcome.NOT_DUE) break;
                if (outcome == RecurringExecutor.Outcome.CREATED) created++;
            }
        }
        return created;
    }

    public int processDueForUser(Long userId) {
        return processDue(userId, LocalDate.now(clock));
    }

    private LocalDate computeNext(RecurringTransaction r, LocalDate notBefore) {
        LocalDate last = logs.maxOccurrence(r.getId());
        LocalDate base = last;                                         // continue after the last executed occurrence
        if (notBefore != null && (base == null || base.isBefore(notBefore.minusDays(1)))) base = notBefore.minusDays(1);
        LocalDate next = base == null ? r.getStartDate() : RecurrenceCalculator.nextAfter(r.getStartDate(), r.getFrequency(), base);
        if (r.getEndDate() != null && next.isAfter(r.getEndDate())) return null;
        return next;
    }

    private RecurringTransaction owned(Long userId, Long id) {
        return repo.findByIdAndUserId(id, userId).orElseThrow(() -> ApiException.notFound("Recurring transaction"));
    }

    private void apply(Long userId, RecurringTransaction r, Request req, boolean creating) {
        if (req.endDate() != null && req.endDate().isBefore(req.startDate())) {
            throw ApiException.validation("endDate", "must not be before the start date");
        }
        Category c = resolve(() -> categories.owned(userId, req.categoryId()), "categoryId", "category not found");
        PaymentMethod p = resolve(() -> paymentMethods.owned(userId, req.paymentMethodId()), "paymentMethodId", "payment method not found");
        if (!c.getType().name().equals(req.type().name())) {
            throw ApiException.validation("categoryId", "category type must match the transaction type");
        }
        boolean categoryChanged = creating || r.getCategory() == null || !r.getCategory().getId().equals(c.getId());
        boolean paymentChanged = creating || r.getPaymentMethod() == null || !r.getPaymentMethod().getId().equals(p.getId());
        if (categoryChanged && !c.isActive()) throw ApiException.validation("categoryId", "category is inactive");
        if (paymentChanged && !p.isActive()) throw ApiException.validation("paymentMethodId", "payment method is inactive");
        r.setType(req.type());
        r.setAmount(req.amount());
        r.setCategory(c);
        r.setPaymentMethod(p);
        r.setDescription(req.description() == null || req.description().isBlank() ? null : req.description().trim());
        r.setFrequency(req.frequency());
        r.setStartDate(req.startDate());
        r.setEndDate(req.endDate());
    }

    private static <T> T resolve(Supplier<T> lookup, String field, String message) {
        try {
            return lookup.get();
        } catch (ApiException e) {
            throw ApiException.validation(field, message);
        }
    }
}
