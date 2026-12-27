<<<<<<< HEAD
# Personal Finance Manager (PFM)

Multi-user income and expense tracker. Implements SRS **PFM-PID-SRS-001 v1.0** (`docs/project-requirements.docx` once you copy it in).

| Layer | Stack |
|---|---|
| Frontend | React 18, TypeScript, Material UI, React Router, Axios, Recharts (Vite) |
| Backend | Java 21, Spring Boot 3.4, Spring Security (JWT + rotating refresh cookie), Spring Data JPA |
| Database | MySQL 8, Flyway migrations |
| Hosting (proposed) | Netlify (SPA) · Railway (API + MySQL) · GitHub |

```
expense-tracker/
├── backend/    Spring Boot API   (com.expensetracker.{auth,user,category,payment,transaction,budget,savings,recurring,dashboard,report})
├── frontend/   React SPA
├── docs/       api-specification.md · database-design.md · deployment-runbook.md
└── docker-compose.yml
```

## Run it

**A. Everything in Docker** (MySQL + API + web)
```bash
cp .env.example .env        # fill DB_PASSWORD, MYSQL_ROOT_PASSWORD, JWT_SECRET
docker compose up --build   # web http://localhost:8081 · API docs http://localhost:8080/swagger-ui.html
```

**B. Develop locally**
```bash
docker compose up -d mysql                                  # or any MySQL 8 with db/user "pfm"
cd backend  && mvn spring-boot:run -Dspring-boot.run.profiles=dev     # API on :8080
cd frontend && npm install && npm run dev                              # web on :5173 (proxies /api)
```

**C. No MySQL at all** (in-memory H2, data lost on restart, demo only)
```bash
cd backend && mvn spring-boot:run -Pdemo -Dspring-boot.run.profiles=h2
```

## Test
```bash
cd backend  && mvn verify      # unit + API integration tests (H2 in MySQL mode)
cd frontend && npm test && npm run build
```

## Requirement coverage
Every FR/BR/AC from the SRS is mapped in `docs/requirements-traceability.md`. Open decisions (OD-xx) were resolved with the SRS's suggested defaults and are listed there too.

## Security highlights
BCrypt(12) passwords · 15-min JWT access token held in memory only · 14-day refresh token in an HttpOnly cookie, stored hashed, rotated on every use with reuse detection · every query scoped by the authenticated user, foreign ids return 404 · composite FKs `(id,user_id)` stop cross-user references at the database level · safe error bodies with request ids · CSV formula-injection guard · secrets only via environment variables.
=======
# expense-tracker
>>>>>>> 2ab586a28490b075aa7a766c4f7e93fa1fcddfe1
