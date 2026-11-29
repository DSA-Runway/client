# DSARunway redesign: handoff for implementation

Design canvas (all nine screens, interactive): https://claude.ai/artifact/JakYnDotRQG5Vcq3He3Gu2

This folder is everything needed to rebuild the DSARunway frontend (`client/`, Next.js App Router) in the new design. Keep every feature and all copy from the existing app; only the visual design, layout and shared shell change.

## What is in this folder

| Path | What it is | How to use it |
|---|---|---|
| `screens/*.html` | Each screen as plain static HTML in its opening state. Open `screens/index.html` in a browser. Only the theme button works; CSS animations and the film loops play. | The visual source of truth for layout, spacing, copy and CSS motion. |
| `artboards/*.dc.html` | The canvas sources: markup plus one small logic class per screen (`vals()` returns the data and handlers). | Read for interaction logic: state shape, filters, step frames, canned replies. Do not ship these; they depend on the canvas runtime. |
| `tokens.css` | Colour tokens for both themes, fonts, and every shared class. | Port to `globals.css`. This replaces the per-page inline tokens. |
| `animations/anims.js` | Seven canvas films as pure functions `draw(ctx, t)`. No dependencies. | Use the rendered files, or wrap in a React component (`useEffect` + `requestAnimationFrame`). |
| `animations/player.html` | Standalone player for the seven films. | Open to preview. |
| `media/video/*.mp4` | The films at 1280x720, 30 fps, H.264. | `<video autoPlay loop muted playsInline poster="...">` |
| `media/loops/*.webp` | The same films as animated WebP (what the canvas shows). | Fallback where video is awkward. |
| `media/posters/*.jpg` | One still per film. `runway-night.jpg` is the page-header background. | Posters, header band. |

## Routes and screens

| Route | Screen file | Existing file to rewrite | Notes |
|---|---|---|---|
| `/` | `screens/index.html` | `app/page.tsx` | Guest navbar (Log in, Start learning). |
| `/dashboard` | `screens/dashboard.html` | `app/dashboard/page.tsx` | |
| `/learn` | `screens/learn.html` | `app/learn/page.tsx` | Uses the global navbar and footer. Tutor and Compiler are two modes of one panel. |
| `/visualizer` | `screens/visualizer.html` | `app/visualizer/page.tsx` | |
| `/topics` | `screens/topics.html` | `app/topics/page.tsx` | A list grouped by gate, not a card grid. |
| `/topics/[topic]/[id]` | `screens/lesson.html` | new | Renders `GET /api/content/{id}` and drives the lesson backend (below). |
| `/sheets` | `screens/sheets.html` | new | Core sheet plus the three DSR-locked rewards. |
| `/login`, `/signup`, `/forgot-password` | `screens/login.html` | the three auth pages | One layout, four states (`login`, `signup`, `forgot`, `sent`) in `artboards/Auth.dc.html`. |
| `/profile` | `screens/profile.html` | `app/profile/page.tsx` | |

## The shared shell (same on every page)

1. **Navbar** (`components/layout/Navbar.tsx`): a floating glass pill, sticky at the top, that sits over the hero film or the page header. Logo left; links centred in this order: Home, Dashboard, Learn, Visualizer, Topics, Sheets; theme button and avatar (or Log in + Start learning for guests) right. The active link has a filled pill and an amber dot. Below 860 px the links move to a second, horizontally scrollable row.
2. **Page header band**: breadcrumb, page title, one line of description and the page's main action, over `media/posters/runway-night.jpg` with a dark scrim. Every page except the landing page and auth uses it. Build it once as `<PageHeader crumbs title sub actions />`. Its top padding (`.undernav`) leaves room for the floating navbar.
3. **Work panel**: anything that runs (visualizer stage, tutor, compiler) sits in one rounded frame: a toolbar row on top (pill buttons on the left, actions on the right), the stage, then a status or legend row. Learn and Visualizer share this exactly.
4. **Footer**: link columns, the Thapar credit and a large faint wordmark, on every page except auth.

Keep the route progress bar and the per-route fade from the current app.

## Logo

Unchanged. "DSA" + "Runway" in Playfair Display 700, with "Runway" in `#f59e0b`. Use this one wordmark everywhere (navbar, footer, auth, films). Remove the Brain-icon mark and the three-ellipse SVG.

## Design language

- **Idea**: a night airfield. Film behind the hero, a glass navbar, soft dark panels, one amber signal colour.
- **Themes**: dark ("night") is the default; light ("day") is the alternative. Tokens are in `tokens.css` under `[data-theme]`. Persist the choice in `localStorage["dsa-theme"]` as today. Films, code and stages stay dark in both themes.
- **Type**: Bricolage Grotesque 600 in sentence case for headings (`.d`), with one or two words per heading in Playfair Display italic, amber (`.acc`). IBM Plex Sans for text. IBM Plex Mono for labels, data and code. Nothing is set in all capitals.
- **Colour meaning**: amber = active or current, green = done or visited, blue = waiting in a queue, red = error. Do not use them decoratively.
- **Difficulty**: one, two or three bars plus the word (`.pip.pE/.pM/.pH`), never colour alone.
- **Progress**: a dashed centre-line (`.dash`).
- **Shape**: cards 16 to 20 px radius, buttons and chips fully rounded, 1 px hairline borders.

## Motion on the landing page

| What | How it is built in the design | Class or source |
|---|---|---|
| Hero film | Night takeoff behind the headline | `media/video/takeoff.mp4` |
| Headline | Each word rises in with a blur, staggered | `.w` + `@keyframes wd` |
| Hero on scroll | Text drifts down and fades, film zooms | `.heroin`, `.heroimg` (CSS scroll timeline; no-op where unsupported) |
| Sections on scroll | Rise and fade in as they enter the viewport | `.sr` (CSS view timeline; use an IntersectionObserver or Framer Motion `whileInView` in the real app) |
| Scroll cue, ticker, topic rows | Looping CSS | `.cue`, `.tick`, `.marq` |
| Live binary search | Real algorithm stepping every 1.5 s, with Pause and Step | `timeline()` in `artboards/Main.dc.html` |
| Card border beam | A light travelling round the border | `.beam` |
| Six feature tiles | Orbiting agents, film, voice waveform, sources lighting up, mastery bars, typing dots | `.orb`, `.eq`, `.src`, `.mbf`, `.dot3` |
| Agent routing | Active agent changes every 2 s; a packet travels its route | `agents` in `vals()`, `.pk` |
| Film cards | Zoom on hover, card lifts | `.hov`, `.vid` |
| CTA | Keyboard film, blurred and dimmed, behind the headline | `media/video/keyboard-typing.mp4` |

All of it must stop under `prefers-reduced-motion`.

## Films and where they go

| Film | Files | Used on |
|---|---|---|
| Night takeoff (12 s) | `takeoff.*` | Landing hero |
| Runway at night (8 s seamless loop) | `runway-night.*` | Login panel; its still is the header band |
| Binary search | `binary-search.*` | Landing "Watch it run" |
| Bubble sort | `bubble-sort.*` | Landing "Watch it run" |
| Graph BFS | `graph-bfs.*` | Landing "Watch it run", feature tile |
| Reverse a linked list | `linked-list-reverse.*` | Landing "Watch it run" |
| Keyboard typing | `keyboard-typing.*` | Landing compiler section, CTA background |

### Replacing the two ambient films with AI-generated footage

The takeoff and runway films are drawn in code. If you generate cinematic footage (Higgsfield or similar), keep the same file names and the swap is automatic. Suggested prompts:

- `takeoff.mp4`: "Cinematic night shot from a cockpit-height camera accelerating down a wet airport runway, white centre-line lights and amber edge lights streaking past, city glow on the horizon, the camera lifts off and climbs through thin cloud. Dark, moody, shallow haze, no people, no text, 16:9, 10 seconds."
- `runway-night.mp4`: "Seamless loop, low camera gliding forward along an empty airport runway at night, rows of white and amber lights converging at the horizon, blue taxiway lights at the sides, control tower silhouette, wet tarmac reflections, no aircraft, no text, 16:9, 8 seconds."

Keep the left 45% of the frame dark and uncluttered: the headline sits there.

## Live (DOM) animations to port from the artboards

- **Visualizer**: `build()` in `artboards/Visualizer.dc.html` produces the step frames for linked list traversal, BFS, DFS, three tree traversals and three sorts. Sorting bars are keyed by id and move with `left` transitions so they physically swap. Each frame carries the code line to highlight, a message, and the queue or stack contents. Run plays the frames; Step advances one.
- **Lesson player**: frames with low / mid / high markers, Prev / Play / Next, a scrubber and concept jump buttons.
- **Learn**: canned agent replies after 1.8 s, the terminal command set, four terminal themes, a small syntax tokenizer (`tokens()`).

## Lesson page and the lesson backend

| UI | Endpoint |
|---|---|
| "Generate lesson" bar and its 0 to 100% progress | `POST /generate`, then poll `GET /job/{job_id}` |
| Frame image, narration, frame counter | `GET /frame/current`, `GET /frames/{session_id}/{filename}` |
| Prev / Next | `POST /frame/prev`, `POST /frame/next` |
| Scrubber | `GET /frame/{frame_id}` |
| Jump to concept buttons | `GET /concepts`, `POST /jump/{concept}` |
| "Explain this frame" | `POST /explain/current` |
| Ask a doubt | `POST /ask` (the reply is labelled clarification, navigation or what-if) |
| Mic button | `WS /voice/session` with browser speech recognition and synthesis |

In the design the stage is drawn in the DOM. In the real app, show the backend's rendered PNG frame in that same stage area. The sections under the player (intuition, approaches, code in C++ / Java / Python, worked example, edge cases, pitfalls, common doubts) map one to one onto the `SubtopicContent` model from `GET /api/content/{id}`.

## What is mock in the design

- Tutor replies are the canned ones from the current app.
- The compiler's Run prints a fixed result. Keep the real Wandbox integration, terminal commands, auto-save and the complexity estimator from the current `learn/page.tsx`.
- Dashboard numbers, sessions, achievements and the heatmap are sample data, made consistent with each other (4 of 30 topics, 13%).
- The binary search lesson text and the rows of the core sheet are samples. Use the authored lessons and `subtopics.ts`.
- Sheets is a new feature: only its page design exists.

## Fixes to carry through

- One curriculum source for the landing page, Learn sidebar, Topics and Sheets. The second "Binary Search" under Algorithms is renamed "Searching".
- Landing numbers are real: 5 agents, 30 topics, 249 lessons, 4 languages. The "thousands of engineers" line is gone.
- Every page is responsive: grids use `repeat(auto-fit, minmax(min(Npx, 100%), 1fr))` and wide tables scroll inside their own box.
