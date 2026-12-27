# Deployment & Operations Runbook — PFM v1.0

> Hosting plans, free-tier limits and prices change. Re-check Netlify and Railway terms before committing to production (SRS 8.3 caveat). Never use an ephemeral filesystem for MySQL.

## 1. Environment variables (backend)

| Variable | Required | Example / notes |
|---|---|---|
| `DB_URL` | yes | `jdbc:mysql://HOST:3306/pfm?serverTimezone=UTC&characterEncoding=utf8` (add `useSSL=true` if the DB requires TLS) |
| `DB_USERNAME`, `DB_PASSWORD` | yes | least-privilege user: DML + DDL on the `pfm` schema only (Flyway needs DDL) |
| `JWT_SECRET` | yes | ≥ 32 chars, random (`openssl rand -base64 48`). Rotating it signs everyone out (access tokens only live 15 min) |
| `CORS_ORIGINS` | yes | comma list of exact SPA origins, e.g. `https://pfm.example.com`. Not needed when the SPA proxies `/api` |
| `COOKIE_SECURE` | prod: `true` | `false` only for plain-http localhost |
| `COOKIE_SAMESITE` | default `Lax` | use `Lax` with the same-origin proxy below; `None` only for a direct cross-site API call (requires `Secure`) |
| `APP_TIMEZONE` | default `Asia/Kolkata` | zone for "today", monthly boundaries and the recurring job |
| `PORT` | set by Railway | |

Secrets live only in the hosting provider's variable store. Nothing secret is in git or in the frontend bundle (the SPA only knows its API base URL).

## 2. First deployment

1. **GitHub**: push the repo, protect `main` (PR + passing CI).
2. **Railway — MySQL**: add a MySQL service with a persistent volume. Note host, port, user, password.
3. **Railway — API**: deploy `backend/` (Dockerfile). Set the variables above. Health check path: `/actuator/health`. Flyway creates the schema on first boot.
4. **Netlify — web**: base dir `frontend`, build `npm run build`, publish `dist`. In `frontend/netlify.toml` uncomment the `/api/*` redirect and put your Railway URL in it. This keeps the refresh cookie first-party (no `SameSite=None`, no CORS).
5. Open the site → register → add a transaction → sign out/in → confirm it persists. Open `https://API/swagger-ui.html` for the interactive API docs.

## 3. Release & rollback
- Release = merge to `main`, tag `vX.Y.Z`. Flyway migrations are forward-only and **never edited after release**; fix forward with a new `V<n>__` file.
- Rollback the API by redeploying the previous image/tag. Before any migration that drops or rewrites data, take a manual backup first.

## 4. Backup & restore (NFR-BACK-01) — must be tested before launch
```bash
# backup
mysqldump --single-transaction --routines -h HOST -u USER -p pfm | gzip > pfm_$(date +%F).sql.gz
# restore into an empty database
gunzip -c pfm_YYYY-MM-DD.sql.gz | mysql -h HOST -u USER -p pfm
```
Enable the provider's automated backups too. Perform a restore drill into a scratch database monthly and run the smoke checklist against it.

## 5. Smoke checklist (acceptance AC-01…AC-10)
Register · log in · create income + expense · dashboard totals match · cross-user URL returns 404 · set a budget and watch usage · create a recurring item and press "Run due now" twice (one transaction per occurrence) · export CSV · redeploy the API and confirm data is still there.

## 6. Monitoring
Logs are written to stdout; every request carries `X-Request-Id`, and error responses return the same id so support can find the log line. Passwords, tokens and transaction details are never logged. Health: `GET /actuator/health`. Add an uptime monitor on it.

## 7. Operational notes
- The recurring job runs daily 00:05 (`app.recurring.cron`) and is safe on multiple instances (unique key). "Run due now" in the UI triggers the same logic for one user.
- Login rate limiting is not built in (see known gaps); put the API behind the provider's rate limiting / WAF for production.
