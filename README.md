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
| `/sheets` | DSA practice sheets with progress; more sheets unlock with DSR points |
| `/dashboard` | Progress, DSR rewards, achievements, GitHub-style streak heatmap, **your saved visual lessons** |
| `/profile` | Display name, sign out |
| `/login` · `/signup` · `/forgot-password` | Supabase sign-in (Google / email) when the backend has it configured; guest mode otherwise |

### DSR rewards
+1 DSR per daily visit · +10 per daily successful code run · +10 per finished lesson. Milestones unlock a Bronze badge, the Pattern Playbook, the Company-wise sheet and a mock-interview pass (`src/lib/dsr.ts`).

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 + one CSS-variable token set (`src/app/globals.css`) for dark/light; fonts via `next/font` (Bricolage Grotesque, Inter, JetBrains Mono, Playfair Display) |
| Backend | DSA Runway FastAPI (`src/lib/api.ts` is the typed client) |
| Auth | Supabase JS, configured at runtime from the backend's `GET /config`; guest mode by default |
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
- **Shared shell** — `PageShell` (background + navbar) wraps every content page; `/learn` and the auth screens have their own chrome. Page-specific CSS is scoped under a `.pg-*` class.
- **Authored content** — Markdown under `src/content/<topic>/<id>.md`, parsed server-side (`src/content/registry.ts`) for `/lesson/[id]` and `GET /api/content/[id]` (`?format=prompt` returns the grounded tutor prompt).
- **Client persistence** — playground files, DSR points, terminal theme, sheet ticks and the backend session id live in `localStorage`, each behind a small load/save function.

## Team

Sachin Goyal · Raghav Chhabra · Aksh Khurana · Prachi
Thapar Institute of Engineering & Technology — TIET-UQ Centre of Excellence in Data Science and AI
