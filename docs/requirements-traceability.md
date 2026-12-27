# Requirements Traceability — SRS PFM-PID-SRS-001 v1.0

Status key: **Built** = implemented in code · **Verified (FE)** = frontend build + unit tests executed · **Backend not yet compiled/run** — see note at the bottom.

## Functional requirements

| ID | Where implemented | Test |
|---|---|---|
| FR-AUTH-01 | `auth/AuthService.register`, `RegisterPage` | `ApiFlowTest.ac01…`, `duplicateEmail…` |
| FR-AUTH-02 | `AuthService.login`, `AuthController.logout` | `ac01…` |
| FR-AUTH-03 | `auth/SessionService` (hashed, rotated, reuse detection), `AuthContext` silent refresh | `ac01…`, `reusedRefreshToken…` |
| FR-AUTH-04 | `user/UserService` + Profile page | `profileUpdateAndPasswordChange` |
| FR-TRX-01…04 | `transaction/*`, Transactions page | `ac02_ac05_ac06…` |
| FR-CAT-01, FR-PAY-01 | `category/*`, `payment/*` (+ default seeding) | `deactivatedCategory…` |
| FR-DASH-01/02 | `dashboard/*`, Dashboard page | `ac02_ac05_ac06…` |
| FR-BUD-01/02/03 | `budget/*`, Budgets page | `ac07…` |
| FR-SAV-01/02 | `savings/*`, Savings page | `savingsProgress…` |
| FR-REC-01/02 | `recurring/*` (+ `RecurringScheduler`) | `ac08…`, `RecurrenceCalculatorTest` |
| FR-REP-01 | `report/ReportService`, Reports page | `ac02_ac05_ac06…` |
| FR-REP-02 | CSV export (`report/ReportController`) | `ac09…`, `CsvWriterTest` |
| FR-SET-01 | currency + date format in Profile | `profileUpdate…` |

## Business rules
BR-01/02 every service takes `CurrentUser.id()`; no request DTO has a user id · BR-03 `@DecimalMin`, `DECIMAL(12,2)`, `BigDecimal`, DB CHECK · BR-04 enum · BR-05/06 `TransactionService.apply` + composite FKs · BR-07 `DashboardService.Totals.net()` (computed) · BR-08 `BudgetService.spentInMonth` · BR-09 soft deactivate only · BR-10 `UNIQUE(recurring_id, occurrence_date)` + `RecurringExecutor` · BR-11 inclusive `[from,to]`, calendar-month budgets, single `Clock` in `app.timezone` · BR-12 safe handler, no financial data in logs.

## Acceptance scenarios
AC-01…AC-09 are automated in `ApiFlowTest`. AC-10 (data survives redeploy) is satisfied by the persistent MySQL volume and checked in the runbook smoke list.

## Open decisions — resolved with the SRS's suggested defaults
| ID | Decision taken | Status |
|---|---|---|
| OD-01 | INR default, user can change currency (display) | built |
| OD-02 | Calendar year + optional Indian financial year (Apr–Mar) | built |
| OD-03 | E-mail verification | **deferred** (needs an e-mail provider) |
| OD-04 | Password reset by e-mail | **deferred** (same dependency); password *change* is built |
| OD-05 | Separate contribution history table | built |
| OD-06 | Soft deactivate categories/payment methods | built |
| OD-07 | Scheduled backend job with idempotency log | built |
| OD-08 | CSV only | built (Excel/PDF not built) |
| OD-09 | In-app notifications | not built (budget over-usage is shown visually) |
| OD-10…12 | hosting budget, shared wallets (out of scope), account deletion | **open** |

## Known gaps vs. an enterprise production bar
Login rate limiting / account lock-out · e-mail verification and reset (OD-03/04) · Excel/PDF export · account deletion workflow (OD-12) · end-to-end browser tests (only API-level and unit tests exist) · audit log of security events beyond application logs.
