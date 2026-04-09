# IdeaCapture

Voice-first idea capture and cleanup app built with Node, Next.js, and PostgreSQL.

## Stack

- `apps/api`: Express API + PostgreSQL persistence
- `apps/web`: Next.js App Router UI
- Tailwind + shadcn-style component primitives
- Docker Compose for local Postgres
- npm workspaces at repo root

## Prerequisites

- Node.js 20+
- Docker Desktop

## Setup

```powershell
cd C:\dev\IdeaCapture
copy .env.example .env
npm install
docker compose up -d
```

## Run

```powershell
npm run dev
```

Apps:
- Web: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:4000](http://localhost:4000)
- Health: [http://localhost:4000/health](http://localhost:4000/health)

## Current Product Behavior

- Capture raw ideas in a left input panel.
- Voice capture uses browser recording (`MediaRecorder`) + API transcription.
- Refine text with LLM into casual paragraph-style output.
- Edit refined output directly before saving.
- Save either:
  - `Save Draft` (refined content)
  - `Save Verbatim` (raw content only, no refine step)
- Browse saved ideas on `/ideas`.
- Edit or delete ideas in modal editor.
- Version history is created per save on the backend.

## API Routes

- `GET /health`
- `POST /refine`
- `POST /transcribe`
- `GET /ideas`
- `POST /ideas`
- `GET /ideas/:id`
- `PUT /ideas/:id`
- `DELETE /ideas/:id`
- `GET /users` (legacy scaffold)
- `POST /users` (legacy scaffold)

## Env Vars

Defined in `.env.example`:

- `POSTGRES_DB`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_PORT`
- `API_PORT`
- `DATABASE_URL`
- `WEB_PORT`
- `NEXT_PUBLIC_API_BASE_URL`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `OPENAI_TRANSCRIBE_MODEL`
- `OPENAI_API_BASE`

## Troubleshooting

- If save fails with DB errors:
  - Confirm Docker Postgres is running: `docker compose ps`
  - Check health endpoint: `http://localhost:4000/health`
  - Ensure `DATABASE_URL` uses `127.0.0.1` (not `localhost`) on this machine.
- If web shows stale runtime errors:
  - Stop node processes, clear `apps/web/.next`, restart web dev server.

## Quick QA Checklist

### Smoke Test (2 min)

Run this before/after small code changes:

1. Startup
- `docker compose ps` shows `ideacapture-db` running.
- Web loads at `http://localhost:3000`.
- API health returns `{"status":"ok","db":"connected"}` at `http://localhost:4000/health`.

2. Voice + capture
- Focus `Raw Idea Input`.
- Click `Start Mic`, speak one short sentence, click `Stop Mic`.
- Confirm waveform/mic-level feedback appears and text is appended.

3. Save + list
- Click `Save Verbatim`.
- Open `/ideas` and confirm the new item appears.

### Full Regression (10 min)

Run this before merging/deploying bigger changes:

1. Startup checks
- `docker compose ps` shows `ideacapture-db` running.
- Web loads at `http://localhost:3000`.
- API health returns `{"status":"ok","db":"connected"}` at `http://localhost:4000/health`.

2. Voice capture flow
- Focus `Raw Idea Input`.
- Click `Start Mic`, speak a short sentence, click `Stop Mic`.
- Confirm waveform/mic-level feedback is visible while recording.
- Confirm transcribed text is appended into the focused field.

3. Refine flow
- Click `Refine Draft`.
- Confirm output is paragraph-style text and editable in place.
- Manually edit a word in output and verify cursor/keyboard editing works.

4. Save flows
- `Save Draft` stores refined output and shows saved version status.
- `Save Verbatim` stores raw content without running refine.

5. Ideas library flow
- Open `/ideas`.
- Confirm new item appears near top.
- Open `Edit`, change title/category/tags/text, save.
- Re-open item and verify edits persisted.
- Delete one test idea and confirm it disappears from the list.

6. Error handling sanity
- Stop DB temporarily and verify health shows disconnected.
- Attempt save and confirm UI shows a clear failure message.
- Restart DB and verify save works again.

## Key Files

- Root workspace: `package.json`
- DB service: `docker-compose.yml`
- API entry: `apps/api/src/index.js`
- API DB config/schema: `apps/api/src/db/pool.js`
- Dashboard hook: `apps/web/hooks/use-user-dashboard.js`
- Dashboard UI: `apps/web/components/dashboard/user-dashboard-view.jsx`
- Ideas page: `apps/web/app/ideas/page.js`
