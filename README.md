# DSARunway

**Your smart DSA learning companion** — an agentic AI tutoring platform for Data Structures & Algorithms, built as a capstone project at Thapar Institute of Engineering & Technology under the TIET–UQ Centre of Excellence in Data Science and AI.

This is the web frontend (Next.js). It talks to the [DSA Runway backend](https://github.com/DSA-Runway/Backend) (FastAPI), which turns any DSA topic into a frame-by-frame visual lesson, answers grounded doubts, and runs the voice teacher.

## Features

| Route | What it does |
|---|---|
| `/` | Landing page |
| `/learn` | VS Code-style workspace: **AI tutor chat** (grounded in the current visual lesson via the backend) + **compiler playground** (C++ / Python / Java / JavaScript, run on [Wandbox](https://wandbox.org) cloud VMs, multi-file, interactive terminal, complexity estimate) |
| `/lesson/visual` | **Visual Lesson Studio** — type a topic, the backend renders a step-by-step lesson (Matplotlib frames + narration); play/step/jump by concept, ask the teacher, explain a frame, voice teacher, My Lessons (resume) |
| `/lesson/[id]` | **Authored lesson** — 249 hand-written lessons (theory, approaches with steps, code in C++/Java/Python, worked examples, common doubts) with a step player and a link to generate the visual version |
| `/topics` | Curriculum browser: 6 categories, 30 topics, 261 subtopics; green dot = lesson authored |
| `/visualizer` | Interactive linked-list / graph (BFS, DFS) / binary-tree traversal / sorting visualizations |
| `/sheets` | DSA practice sheets with progress; more sheets unlock with DSR points. Ticks on the core sheet (`src/lib/sheet.ts`) drive the dashboard's streak and learning path |
| `/dashboard` | Progress, DSR rewards, achievements, **your saved visual lessons**. The streak heatmap counts the days a core-sheet problem was ticked; "Next on your path" scores each topic by its sheet coverage (80%+ → new topic, 50–79% → minor revision, under 50% → revise again) |
| `/profile` | Display name, sign out |
| `/login` | Sign in with Google through Supabase, `@thapar.edu` accounts only (a first sign-in creates the account). No passwords, no guest mode |

### DSR rewards
+1 DSR per daily visit · +10 per daily successful code run · +10 per finished lesson. Milestones unlock a Bronze badge, the Pattern Playbook, the Company-wise sheet and a mock-interview pass (`src/lib/dsr.ts`).

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Plain CSS: one design system in `src/app/globals.css` (tokens for the night and day themes plus every shared class) and a small scoped stylesheet per page; fonts via `next/font` (Bricolage Grotesque, IBM Plex Sans, IBM Plex Mono, Playfair Display) |
| Backend | DSA Runway FastAPI (`src/lib/api.ts` is the typed client) |
| Auth | Supabase JS (Google OAuth, `@thapar.edu` only: `src/lib/auth.tsx`), configured at runtime from the backend's `GET /config`. The domain check in the browser is a courtesy; Supabase and the backend must enforce it |
| Code execution | Wandbox compile API |
| Markdown | react-markdown + remark-gfm (authored lessons) |

## Getting started

```bash
npm install
cp .env.local.example .env.local   # optional — defaults to the live backend
npm run dev                         # http://localhost:3000
```

```env
# .env.local
NEXT_PUBLIC_API_BASE_URL=https://backend-o7ft.onrender.com   # or http://127.0.0.1:8000 for a local backend
```

Other scripts: `npm run build` · `npm start` · `npx eslint src` · `npx tsc --noEmit`

The free Render instance sleeps when idle; the first request can take ~30 s. The UI shows a "waking up" state instead of an error.

## How the backend is used

| Backend endpoint | Used by |
|---|---|
| `POST /session/create` + `X-Session-ID` | every call (`src/lib/api.ts` stores the id, recreates it on 401) |
| `POST /generate` → `GET /job/{id}` | Studio: generate a lesson, poll progress (15 / 45 / 85 / 100 %) |
| `GET /lesson`, `/frame/current`, `POST /frame/next|prev`, `GET /frame/{id}`, `POST /jump/{concept}` | Studio player |
| `GET /frames/{session}/{file}` | frame PNGs |
| `POST /ask`, `POST /explain/current` | Studio chat and the `/learn` tutor (navigation and rebuild intents handled) |
| `WS /voice/session` | Studio voice teacher (browser speech recognition in, speech synthesis out) |
| `GET /user/sessions`, `POST /session/{id}/resume`, `DELETE /session`, `POST /session/{id}/claim` | My Lessons (Studio, Dashboard), sign-in claim |
| `GET /config`, `GET /health` | Supabase setup, status bar |

## Architecture notes

- **Theme** — `data-theme` on `<html>`, applied before paint by an inline script in `layout.tsx`; every colour reads a CSS variable, so pages don't branch on theme.
- **Design system** — "night airfield": a film behind the hero, a floating glass navbar, soft dark panels and one amber signal colour. Colour carries meaning (amber = active, green = done, blue = queued, red = error); difficulty is one to three bars plus the word; progress is a dashed runway centre-line. `globals.css` documents each class where it is defined. The design handoff (screens, artboards, film sources) lives in `animations/`.
- **Shared shell** — the root layout mounts the navbar and footer once, so they persist across navigations (both step aside on the auth screens) and only the page fades in. Every page except the landing page and auth opens with `<PageHeader>` (breadcrumb, title, description and main action over the runway still). Anything that runs (visualizer stage, tutor, compiler, lesson player) sits in the same work panel (`.panel`).
- **Films** — seven looping films in `public/media` (`video/*.mp4` with `posters/*.jpg`), played through `<Film>`: fetched and played only while on screen, poster only under `prefers-reduced-motion`. Replace a file under the same name to swap a film.
- **Authored content** — Markdown under `src/content/<topic>/<id>.md`, parsed server-side (`src/content/registry.ts`) for `/lesson/[id]` and `GET /api/content/[id]` (`?format=prompt` returns the grounded tutor prompt).
- **Client persistence** — playground files, DSR points, terminal theme, sheet ticks and the backend session id live in `localStorage`, each behind a small load/save function.

## Team

Sachin Goyal · Raghav Chhabra · Aksh Khurana · Prachi
Thapar Institute of Engineering & Technology — TIET-UQ Centre of Excellence in Data Science and AI
