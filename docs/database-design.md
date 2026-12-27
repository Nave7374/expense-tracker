# Database Design Specification — PFM v1.0

Source of truth: `backend/src/main/resources/db/migration/V1__baseline_schema.sql` (Flyway). Hibernate runs in `ddl-auto: validate` mode only.

## Entities

| Table | Purpose | Notes |
|---|---|---|
| `users` | identity + preferences | unique e-mail (stored lower-case); `currency`, `date_format` preferences |
| `user_sessions` | refresh-token sessions | `token_hash` = SHA-256 of the opaque token (raw token never stored); `revoked_at`, `expires_at` |
| `categories` | INCOME / EXPENSE classification | unique `(user_id,type,name)`; `active` flag (soft deactivate, BR-09) |
| `payment_methods` | how money moved | unique `(user_id,name)`; `active` flag |
| `transactions` | income / expense records | `amount DECIMAL(12,2) > 0`, `txn_date DATE`, optional `recurring_id` |
| `monthly_budgets` | overall monthly budget | unique `(user_id, budget_year, budget_month)` |
| `category_budgets` | per-category monthly limit | unique `(user_id, category_id, year, month)` |
| `savings_goals` | targets | status ACTIVE / PAUSED / CANCELLED / COMPLETED |
| `savings_goal_contributions` | contribution history (OD-05) | saved amount is always the SUM of these rows |
| `recurring_transactions` | schedule templates | `next_run_date` drives the job |
| `recurring_execution_log` | idempotency + audit | **UNIQUE(recurring_id, occurrence_date)** enforces BR-10 |

## Integrity rules enforced in the database
- Every owned table has `user_id` FK → `users(id)`.
- `categories`, `payment_methods`, `savings_goals`, `recurring_transactions` expose `UNIQUE(id, user_id)`; children reference the **pair** `(child_fk, user_id)`, so a transaction can never point at another user's category/payment method (BR-06), even if application code had a bug.
- CHECK constraints: types, frequency, status, `amount > 0`, month 1–12.
- Deleting a category/payment method is not offered by the API (deactivate instead). The FK has no cascade, so it could not corrupt history anyway.

## Indexes
`transactions(user_id, txn_date, id)` list/date range · `transactions(user_id, type, txn_date)` dashboard totals · `transactions(user_id, category_id)` breakdowns · `recurring_transactions(active, next_run_date)` due-job scan · `user_sessions(user_id)`.

## Conventions
BIGINT surrogate keys · `DECIMAL(12,2)` money / `BigDecimal` · `DATE` business dates (no timezone) · `TIMESTAMP` audit columns stored in UTC · inclusive `[from,to]` date ranges; budgets use calendar months in the configured zone (`app.timezone`, default Asia/Kolkata).

## Known limitation / follow-up (OD-12)
Account deletion is not in release 1. When added it must delete in dependency order (transactions → recurring → budgets/goals → categories/payment methods → user) because the composite FKs intentionally have no cascade between sibling tables.

## Retention & backup (to be finalised before launch)
Daily automated backups with 14-day retention; monthly restore test (see deployment runbook). Expired `user_sessions` rows are purged nightly.
