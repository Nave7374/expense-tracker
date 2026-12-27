package com.expensetracker.recurring;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;

/** Daily job (OD-07). Safe to run on several instances at once: the unique key guarantees one transaction per occurrence. */
@Component
@ConditionalOnProperty(prefix = "app.recurring", name = "enabled", havingValue = "true", matchIfMissing = true)
public class RecurringScheduler {

    private static final Logger log = LoggerFactory.getLogger(RecurringScheduler.class);

    private final RecurringService service;
    private final Clock clock;

    public RecurringScheduler(RecurringService service, Clock clock) {
        this.service = service;
        this.clock = clock;
    }

    @Scheduled(cron = "${app.recurring.cron}", zone = "${app.timezone}")
    public void run() {
        int created = service.processDue(null, LocalDate.now(clock));
        log.info("Recurring job finished: {} transaction(s) generated", created);
    }
}
