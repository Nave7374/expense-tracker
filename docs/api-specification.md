# API Specification — Personal Finance Manager (PFM)

Version 1.0 · Implements SRS PFM-PID-SRS-001 §11. This is the contract shared by backend and frontend.
Interactive docs are served by the backend at `/swagger-ui.html` (OpenAPI JSON at `/v3/api-docs`).

## Conventions

- Base path `/api`. JSON bodies. Dates are ISO `yyyy-MM-dd`. Money is a JSON number with max 2 decimals (`DECIMAL(12,2)` server-side).
- Authenticated calls send `Authorization: Bearer <accessToken>`.
- The user identity always comes from the token (BR-02). Bodies/queries never carry a `userId`.
- Another user's record always returns `404 NOT_FOUND` (never 403), so existence is not disclosed.
- **Date ranges** (`from`, `to`) are **both inclusive**, evaluated against the transaction business date (`DATE`, no timezone).
  Budgets use calendar months (first day inclusive → first day of next month exclusive). "Today" uses the configured app time zone (default `Asia/Kolkata`).
- Pagination: `page` (0-based, default 0), `size` (default 20, max 100), `sort=field,dir`. A deterministic `id desc` tiebreaker is always appended.

### Error response (all non-2xx)

```json
{
  "timestamp": "2026-12-21T12:00:00Z",
  "status": 400,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed",
  "requestId": "b1c2…",
  "fieldErrors": [{ "field": "amount", "message": "must be greater than 0" }]
}
```

Codes: `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `INVALID_CREDENTIALS` (401), `NOT_FOUND` (404),
`EMAIL_ALREADY_REGISTERED` (409), `CONFLICT` (409), `INTERNAL_ERROR` (500). The `X-Request-Id` response header equals `requestId`.

### Page envelope

```json
{ "content": [], "page": 0, "size": 20, "totalElements": 0, "totalPages": 0 }
```

## Authentication

| Method | Path | Body | Response |
|---|---|---|---|
| POST | `/api/auth/register` | `{name,email,password}` | `201 AuthResponse` + refresh cookie |
| POST | `/api/auth/login` | `{email,password}` | `200 AuthResponse` + refresh cookie |
| POST | `/api/auth/refresh` | – (cookie; header `X-Requested-With: XMLHttpRequest` **required**) | `200 AuthResponse`, cookie rotated |
| POST | `/api/auth/logout` | – | `204`, session revoked, cookie cleared |

`AuthResponse = { accessToken, tokenType:"Bearer", expiresInSeconds, user: UserDto }`

- Access token: JWT, 15 min. Refresh token: opaque random, 14 days, sent only as HttpOnly cookie `pfm_refresh` scoped to `/api/auth`; only its SHA-256 hash is stored. Every refresh rotates it; re-use of a rotated token revokes all of the user's sessions.
- Password rule: 8–72 chars with at least one letter and one digit.

## Profile

`UserDto = { id, name, email, currency, dateFormat, createdAt }` (`currency` ISO code e.g. `INR`; `dateFormat` one of `dd/MM/yyyy`, `MM/dd/yyyy`, `yyyy-MM-dd`)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/users/me` | – | `UserDto` |
| PUT | `/api/users/me` | `{name,currency,dateFormat}` | `UserDto` |
| POST | `/api/users/me/password` | `{currentPassword,newPassword}` | `204` (other sessions revoked) |

## Categories & payment methods

`CategoryDto = { id, name, type:"INCOME"|"EXPENSE", active }` · `PaymentMethodDto = { id, name, active }`

Default categories/payment methods are seeded per user at registration. Policy (BR-09): **never hard-deleted**; deactivate instead.
Inactive items stay on historical transactions, and cannot be chosen for new/edited transactions.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/categories?type=&includeInactive=false` | list (array) |
| POST | `/api/categories` `{name,type}` | `201`; name unique per user+type (case-insensitive) → `409 CONFLICT` |
| PUT | `/api/categories/{id}` `{name}` | rename |
| PATCH | `/api/categories/{id}/status` `{active}` | activate/deactivate |
| GET | `/api/payment-methods?includeInactive=false` | list (array) |
| POST | `/api/payment-methods` `{name}` | `201` |
| PUT | `/api/payment-methods/{id}` `{name}` | rename |
| PATCH | `/api/payment-methods/{id}/status` `{active}` | |

## Transactions

`TransactionDto = { id, type, amount, categoryId, categoryName, paymentMethodId, paymentMethodName, txnDate, description, notes, recurringId|null, createdAt, updatedAt }`

Request `{ type:"INCOME"|"EXPENSE", amount>0, categoryId, paymentMethodId, txnDate, description?(≤255), notes?(≤1000) }`.
Rules: BR-03 amount > 0; BR-05 category type must equal transaction type; BR-06 category and payment method must belong to the caller (else `400 VALIDATION_ERROR`) and be active.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/transactions?from&to&type&categoryId&paymentMethodId&q&page&size&sort` | `Page<TransactionDto>`; `sort` field ∈ `txnDate`,`amount`,`createdAt`; default `txnDate,desc`; `q` searches description and notes |
| POST | `/api/transactions` | `201 TransactionDto` |
| GET | `/api/transactions/{id}` | |
| PUT | `/api/transactions/{id}` | |
| DELETE | `/api/transactions/{id}` | `204` |

## Dashboard

`GET /api/dashboard/summary?from&to` (defaults to the current calendar month)

```json
{ "from": "2026-12-01", "to": "2026-12-31",
  "totalIncome": 50000.00, "totalExpense": 12000.50, "net": 37999.50,
  "expenseByCategory": [{ "categoryId": 1, "categoryName": "Food", "amount": 4000.00, "percent": 33.3 }],
  "recentTransactions": [ /* up to 5 TransactionDto, newest first */ ] }
```

`net = totalIncome − totalExpense` (BR-07, computed, never stored).

## Budgets

`BudgetUsageDto = { year, month, budgetId|null, amount|null, spent, remaining|null, percentUsed|null }`
`CategoryBudgetDto = { id, categoryId, categoryName, year, month, amount, spent, remaining, percentUsed }`

`spent` = sum of EXPENSE transactions in that calendar month (BR-08). `remaining` may be negative (over budget).

| Method | Path | Notes |
|---|---|---|
| GET | `/api/budgets?year&month` | `BudgetUsageDto` (nulls when no budget is set) |
| POST | `/api/budgets` `{year,month,amount>0}` | upsert, `200 BudgetUsageDto` |
| DELETE | `/api/budgets/{id}` | `204` |
| GET | `/api/category-budgets?year&month` | array of `CategoryBudgetDto` |
| POST | `/api/category-budgets` `{categoryId,year,month,amount>0}` | upsert; category must be an own EXPENSE category |
| DELETE | `/api/category-budgets/{id}` | `204` |

## Savings goals

`SavingsGoalDto = { id, name, targetAmount, targetDate, status:"ACTIVE"|"PAUSED"|"CANCELLED"|"COMPLETED", savedAmount, remainingAmount, progressPercent, createdAt }`
`ContributionDto = { id, goalId, amount, contributionDate, notes }`

`savedAmount` is always the sum of the contribution history (OD-05); it is never edited directly.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/savings-goals?status=` | array |
| POST | `/api/savings-goals` `{name,targetAmount>0,targetDate}` | `201` |
| PUT | `/api/savings-goals/{id}` `{name,targetAmount,targetDate}` | |
| PATCH | `/api/savings-goals/{id}/status` `{status}` | pause/cancel/complete/reactivate |
| GET | `/api/savings-goals/{id}/contributions` | array, newest first |
| POST | `/api/savings-goals/{id}/contributions` `{amount>0,contributionDate,notes?}` | `201`; only while goal is `ACTIVE` |
| DELETE | `/api/savings-goals/{id}/contributions/{contributionId}` | `204` |

## Recurring transactions

`RecurringDto = { id, type, amount, categoryId, categoryName, paymentMethodId, paymentMethodName, description, frequency:"DAILY"|"WEEKLY"|"MONTHLY"|"YEARLY", startDate, endDate|null, nextRunDate|null, active, createdAt }`

Request `{ type, amount, categoryId, paymentMethodId, description?, frequency, startDate, endDate? }`.
A scheduled job (daily, plus on-demand) generates due occurrences idempotently: one execution-log row per `(recurringId, occurrenceDate)` with a unique constraint (BR-10). Monthly/yearly occurrences clamp to the month end (31 Jan → 28/29 Feb) while keeping the original anchor day.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/recurring-transactions` | array |
| POST | `/api/recurring-transactions` | `201` |
| PUT | `/api/recurring-transactions/{id}` | |
| PATCH | `/api/recurring-transactions/{id}/pause` · `/resume` | `RecurringDto` |
| DELETE | `/api/recurring-transactions/{id}` | `204`; already generated transactions are kept |
| POST | `/api/recurring-transactions/run-due` | runs due occurrences for the caller → `{ "generated": n }` |

## Reports

`ReportDto = { from, to, totalIncome, totalExpense, net, expenseByCategory:[{categoryId,categoryName,amount,percent}], incomeByCategory:[…], monthlyTrend:[{month:"2026-12",income,expense,net}], budgetVsActual:[{month:"2026-12",budget|null,spent}] }`

| Method | Path | Notes |
|---|---|---|
| GET | `/api/reports/period?from&to` | max range 5 years |
| GET | `/api/reports/yearly?year&basis=CALENDAR\|FINANCIAL` | `FINANCIAL` = 1 Apr `year` → 31 Mar `year+1` (OD-02) |
| GET | `/api/reports/export/transactions?from&to&type&categoryId&paymentMethodId&q` | `text/csv` attachment |
| GET | `/api/reports/export/summary?from&to` | `text/csv` attachment |

CSV cells starting with `= + - @` are prefixed with `'` to prevent spreadsheet formula injection.

## Operations

`GET /actuator/health` (public, no details). Swagger UI `/swagger-ui.html`.
