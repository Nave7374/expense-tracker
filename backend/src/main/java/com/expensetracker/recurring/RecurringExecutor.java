package com.expensetracker.recurring;

import com.expensetracker.transaction.Transaction;
import com.expensetracker.transaction.TransactionRepository;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;

/**
 * Executes exactly one scheduled occurrence in its own transaction (NFR-REL-01). The transaction row, the execution
 * log row and the advance of {@code nextRunDate} commit atomically, and the UNIQUE(recurring_id, occurrence_date)
 * key makes a replay or a competing instance fail instead of producing a duplicate (BR-10).
 */
@Component
public class RecurringExecutor {

    public enum Outcome { NOT_DUE, CREATED, SKIPPED, DUPLICATE }

    private final RecurringRepository recurring;
    private final RecurringExecutionLogRepository logs;
    private final TransactionRepository transactions;

    public RecurringExecutor(RecurringRepository recurring, RecurringExecutionLogRepository logs,
                             TransactionRepository transactions) {
        this.recurring = recurring;
        this.logs = logs;
        this.transactions = transactions;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public Outcome executeNext(Long recurringId, LocalDate today) {
        RecurringTransaction r = recurring.findWithRefsById(recurringId).orElse(null);
        if (r == null || !r.isActive() || r.getNextRunDate() == null || r.getNextRunDate().isAfter(today)) {
            return Outcome.NOT_DUE;
        }
        LocalDate occurrence = r.getNextRunDate();
        if (r.getEndDate() != null && occurrence.isAfter(r.getEndDate())) {
            r.setNextRunDate(null);
            return Outcome.NOT_DUE;
        }
        LocalDate next = RecurrenceCalculator.nextAfter(r.getStartDate(), r.getFrequency(), occurrence);
        if (r.getEndDate() != null && next.isAfter(r.getEndDate())) next = null;

        if (logs.existsByRecurringIdAndOccurrenceDate(r.getId(), occurrence)) {
            r.setNextRunDate(next);
            return Outcome.DUPLICATE;
        }

        RecurringExecutionLog log = new RecurringExecutionLog();
        log.setRecurringId(r.getId());
        log.setUserId(r.getUserId());
        log.setOccurrenceDate(occurrence);

        if (!r.getCategory().isActive() || !r.getPaymentMethod().isActive()) {
            log.setStatus(ExecutionStatus.SKIPPED);
            log.setMessage("Category or payment method is inactive");
            logs.saveAndFlush(log);
            r.setNextRunDate(next);
            return Outcome.SKIPPED;
        }

        Transaction t = new Transaction();
        t.setUserId(r.getUserId());
        t.setType(r.getType());
        t.setAmount(r.getAmount());
        t.setCategory(r.getCategory());
        t.setPaymentMethod(r.getPaymentMethod());
        t.setTxnDate(occurrence);
        t.setDescription(r.getDescription());
        t.setRecurringId(r.getId());
        t = transactions.save(t);

        log.setStatus(ExecutionStatus.CREATED);
        log.setTransactionId(t.getId());
        logs.saveAndFlush(log);       // flush so a unique-key conflict surfaces here, inside this transaction
        r.setNextRunDate(next);
        return Outcome.CREATED;
    }
}
