# MzansiAgri AI

**Smart Farming. Better Decisions. Stronger Farmers.**
Livestock, breeding, health and finance management for South African goat farmers, with an AI assistant that answers from the farmer's own records.

## Architecture

```
React (Vite, TS, Tailwind) ──JWT──▶ FastAPI /api/v1 ──▶ Supabase Postgres (RLS)
                                        └──▶ OpenAI (backend only)
```

* **Frontend** holds only the public Supabase anon key. All data calls go to the FastAPI backend.
* **Backend** verifies the Supabase JWT, loads the caller's role/status **from the database**, then queries Postgres with a client that carries the *caller's* token, so **RLS applies to every farm-data query**. The service-role key is used only to write notifications/activity logs for an already-verified user and for admin account-status changes.
* **Database** enforces ownership/membership with RLS, per-farm unique animal IDs, category/type and date constraints, and a trigger that stops users changing their own `role`/`status`/`email`.
* **Admins** see aggregates only (`admin_platform_stats`, `admin_recent_activity`) plus the user list. There is intentionally no policy or endpoint exposing farm finances, health records or AI chats to admins.
* **Finance figures** are computed in Python with `Decimal` (`services/finance.py`), used by both the dashboard and the AI assistant. The model is told not to do arithmetic.
* **AI** answers are grounded in a context block built through the user's RLS-scoped client; stored text is fenced as data (prompt-injection guard); responses are tagged `[Recorded]` / `[Calculated]` / `[Guidance]` / `[Estimate]`; it is instructed not to diagnose and to recommend a vet for urgent signs; per-user rate limit and graceful failure messages.
* Kidding dates are `mating + 150 days`, computed server-side and always labelled as estimates.

## Local setup

1. Create a Supabase project. Run `supabase/migrations/0001…0004` in order (SQL editor or `supabase db push`).
2. `cp backend/.env.example backend/.env` and `cp frontend/.env.example frontend/.env`, fill in values.
3. Backend: `cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --reload`  → docs at http://localhost:8000/docs
4. Frontend: `cd frontend && npm install && npm run dev`
5. **First admin:** register normally, then in the Supabase SQL editor run `select public.promote_to_admin('you@example.com');` (not callable through the API).

## Tests

| Suite | Command | What it covers |
|-------|---------|----------------|
| Backend | `cd backend && pytest` | finance maths, domain rules, validation, JWT/role enforcement, AI guard rails |
| Frontend | `cd frontend && npm test` | formatting, validation, route guards |
| E2E | `cd frontend && npm run e2e` | public pages, form validation, redirects, mobile overflow |
| Database RLS | `./tests/rls/run.sh` | 68 checks on a real Postgres with separate farmers, a read-only member, a suspended user, an admin and anon |

The RLS suite uses a small stub of Supabase's `auth`/`storage` schemas (`tests/rls/00_supabase_stub.sql`); re-verify against your actual Supabase project after deploying.

## Deployment

* **Supabase:** apply migrations; enable email confirmation; add the frontend URL to Auth redirect URLs (needed for password reset).
* **Render:** `render.yaml` blueprint; set the secrets listed there.
* **Vercel:** root `frontend/`, set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL=https://<render-app>/api/v1`.
* **CI:** `.github/workflows/ci.yml` runs all four suites.

## Known limitations

* Not yet exercised end-to-end against a live Supabase project or the live OpenAI API (the API layer is tested with mocks and dependency overrides; the SQL is tested on local Postgres).
* AI rate limiting is in-memory (single instance); use Redis if you scale out.
* Farm sharing (`farm_members`) is enforced by RLS but has no invite UI yet.
* In-app notifications only; no SMS/email/WhatsApp.
* Reminders are generated when the notifications page/inbox is loaded, not by a background scheduler.
