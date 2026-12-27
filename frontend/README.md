# Ledgerly — Frontend (PFM web app)

React 18 + TypeScript + Material UI 6 + React Router 6 + Axios + Recharts. Implements the UI for the Personal Finance Manager
(`PFM-PID-SRS-001`) against the contract in `../docs/api-specification.md`.

## Scripts
| Command | What it does |
|---|---|
| `npm install` | install dependencies |
| `npm run dev` | dev server on http://localhost:5173, proxies `/api` → `http://localhost:8080` |
| `npm run build` | type-check (`tsc -b`) and production build to `dist/` |
| `npm test` | Vitest unit/component tests |

## Environment
| Variable | Purpose |
|---|---|
| `VITE_API_BASE_URL` | API origin. **Leave empty** to use relative `/api` (recommended: Vite proxy in dev, nginx/Netlify proxy in prod, cookie stays first-party). |
| `VITE_DEV_PROXY_TARGET` | Dev-only proxy target (default `http://localhost:8080`). |
| `BACKEND_URL` | Docker/nginx runtime only: upstream for `/api/` (default `http://backend:8080`). |

## Auth model
The access token is held **in memory only**; on load the app calls `POST /api/auth/refresh` (HttpOnly cookie + `X-Requested-With`) to restore the session.
A 401 triggers one shared refresh then a single retry; if refresh fails the user is sent to `/login`.

## Deploy
- **Netlify:** `netlify.toml` is ready; uncomment the `/api/*` redirect and point it at the Railway backend.
- **Docker:** `docker build -t pfm-frontend . && docker run -p 8080:80 -e BACKEND_URL=http://host.docker.internal:8080 pfm-frontend`
