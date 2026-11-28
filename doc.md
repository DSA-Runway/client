# DSARunway Frontend: Complete Reference (pre-redesign snapshot, Nov 2026)

> **Historical.** This describes the frontend *before* the redesign and backend integration that replaced it. File names, mock data and the demo-auth setup below no longer match the code; see `README.md` for the current app. It is kept as the record of what the redesign had to preserve.

> This document records everything the previous DSARunway frontend (`client/`) contained: every page, section, component, piece of copy, color, animation, interaction, data model and feature behaviour. It is the input brief for a full UI redesign. The redesign should keep **every feature and piece of content listed here**. Only the visual design and layout should change.

---

## Table of contents

1. [Product overview](#1-product-overview)
2. [Tech stack](#2-tech-stack)
3. [Sitemap and navigation](#3-sitemap-and-navigation)
4. [Current design system](#4-current-design-system)
5. [Global shell (layout, theme, route transitions, navbar)](#5-global-shell)
6. [Page: Landing `/`](#6-page-landing-)
7. [Page: Dashboard `/dashboard`](#7-page-dashboard-dashboard)
8. [Page: Learn workspace `/learn` (AI Tutor + Compiler)](#8-page-learn-workspace-learn)
9. [Page: Topics `/topics`](#9-page-topics-topics)
10. [Page: Visualizer `/visualizer`](#10-page-visualizer-visualizer)
11. [Auth pages `/login`, `/signup`, `/forgot-password`](#11-auth-pages)
12. [Page: Profile `/profile`](#12-page-profile-profile)
13. [DSR rewards system](#13-dsr-rewards-system)
14. [Curriculum and subtopic data](#14-curriculum-and-subtopic-data)
15. [Lesson content system (authored Markdown + API)](#15-lesson-content-system)
16. [Auth and session (demo mode)](#16-auth-and-session-demo-mode)
17. [Client-side persistence (localStorage keys)](#17-client-side-persistence)
18. [Static assets](#18-static-assets)
19. [Unused/leftover components](#19-unusedleftover-components)
20. [What is real vs mocked](#20-what-is-real-vs-mocked)
21. [Known inconsistencies to fix in the redesign](#21-known-inconsistencies-to-fix-in-the-redesign)
22. [File map](#22-file-map)

---

## 1. Product overview

**DSARunway, "Your Smart DSA Learning Companion"**, is an agentic AI tutoring platform for Data Structures and Algorithms (DSA). It is a capstone project at **Thapar Institute of Engineering & Technology (TIET)**, under the **TIET–UQ Centre of Excellence in Data Science and AI**.

**Team:** Sachin Goyal · Raghav Chhabra · Aksh Khurana · Prachi

**Page `<title>`:** `DSARunway — Your Smart DSA Learning Companion`
**Meta description:** "An agentic AI tutor for Data Structures & Algorithms — Socratic tutoring, live visualizations, an in-browser compiler, and curriculum-aware personalized learning."

### Core value propositions (used across the site)
- **Multi-agent AI tutor.** Five agents work together: **Orchestrator, Teacher, Assessment, Feedback, Learning Path**. The Learn page also has a fourth chat mode called **Hint**.
- **Socratic teaching.** The tutor guides with questions instead of handing out answers.
- **Live DSA visualizations.** Linked lists, graphs (BFS/DFS), binary trees (traversals) and sorting.
- **In-browser compiler playground.** Supports C++, Python, Java and JavaScript. Code runs on real cloud VMs through the Wandbox API.
- **RAG-powered and curriculum-aligned.** Answers are grounded in authored lesson content (249 lessons written so far).
- **Persistent learner profile.** Tracks mastery, mistakes and gaps.
- **Multimodal input.** Upload handwritten solutions, images and PDFs, or use voice. The UI for this exists but the features are not wired up.
- **Gamification.** DSR points, reward tiers, achievements, streaks and a GitHub-style heatmap.

### Target user
Engineering students preparing for DSA and placement interviews.

---

## 2. Tech stack

| Layer | Technology |
|---|---|
| Framework | **Next.js 16.1.6** (App Router), **React 19.2.3**, TypeScript 5 |
| Styling | **Tailwind CSS v4** (`@tailwindcss/postcss`), `tw-animate-css`, shadcn/ui setup (style `new-york`, base color `gray`, lucide icons). **Most styling is inline `style={{}}` objects with per-page theme tokens.** No shadcn components are actually generated (there is no `components/ui` folder). |
| Animation | **Framer Motion 12** (main), **GSAP 3.14 + ScrollTrigger** (landing feature/stat cards, visualizer header), `@gsap/react` installed |
| Icons | **lucide-react** (all UI icons), **react-icons/si** (only in the unused logo rolodex) |
| Auth | **next-auth v4** configured (Google + Credentials), but the app runs in **demo mode** with a fake always-logged-in session |
| Markdown | `react-markdown` + `remark-gfm` installed (the tutor chat uses a hand-rolled mini renderer instead) |
| Radix | `@radix-ui/react-dialog`, `react-progress`, `react-tabs`, `radix-ui`. Installed, currently unused |
| Utils | `clsx`, `tailwind-merge`, `class-variance-authority` (`cn()` helper in `src/lib/utils.ts`) |
| Code execution | **Wandbox** public compile API (`https://wandbox.org/api/compile.json`) |
| Fonts | Google Fonts: **Inter** (300–900), **JetBrains Mono** (400–600), **Playfair Display** (400–700) |

**Scripts:** `npm run dev` · `npm run build` · `npm start` · `npm run lint`
**Env vars:** `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

---

## 3. Sitemap and navigation

| Route | Page | Uses the top Navbar? |
|---|---|---|
| `/` | Landing page | Yes |
| `/dashboard` | Learning dashboard: stats, progress, charts, sessions, achievements, DSR rewards, heatmap | Yes |
| `/learn` | Full-screen VS Code-style workspace: AI tutor chat + compiler playground | **No.** Has its own title bar, activity bar and status bar |
| `/topics` | Curriculum browser: 6 categories, 30 topic cards, subtopic lists | Yes |
| `/visualizer` | Interactive DSA visualizer: 4 visualizations | Yes |
| `/profile` | Profile settings (display name) | Yes |
| `/login` | Sign in | No (split-screen auth card) |
| `/signup` | Create account | No |
| `/forgot-password` | Password reset (form → "check your email" state) | No |
| `GET /api/content/[id]` | JSON API: lesson content or grounded system prompt | n/a |
| `/api/auth/[...nextauth]` | NextAuth handler | n/a |

### Navbar items (in order)
`Home (/)` · `Dashboard (/dashboard)` · `Learn (/learn)` · `Visualizer (/visualizer)` · `Topics (/topics)`

### Cross-links between pages
- Landing hero: **Start Free Session** → `/learn`, **See Visualizer** → `/visualizer`
- Landing CTA: **Start Free Session** → `/learn`, **View Dashboard** → `/dashboard`
- Landing footer, Learn column: AI Tutor Session `/learn`, Algorithm Visualizer `/visualizer`, DSA Topics `/topics`, Progress Dashboard `/dashboard`
- Landing footer, DSARunway column: Home `/`, Learner Login `/login`, Create Account `/signup`, My Profile `/profile`
- Dashboard: **Resume Learning** → `/learn`, "View all" (DSA Progress) → `/topics`, Quick Actions → `/learn`, `/visualizer`, `/topics`, `/dashboard`
- Topics: per-topic **Start** → `/learn`, problem rows → `/learn`, bottom CTA **Visualize** → `/visualizer`, **Start Learning** → `/learn`
- Learn title bar: red traffic-light dot → `/`, **Dashboard** → `/dashboard`, **Home** → `/`. Activity bar dashboard icon → `/dashboard`
- Navbar avatar dropdown: Profile Settings `/profile`, Dashboard `/dashboard`, Sign Out (no-op in demo)
- Auth: login ↔ signup, login → forgot-password, forgot-password → "Back to Sign In" `/login`. Successful login/signup → `/dashboard`

---

## 4. Current design system

The current look is a **dark-first "premium dev tool" aesthetic**: deep navy/near-black backgrounds, **amber/gold as the primary brand color**, plus purple, cyan, green and pink accents, glassmorphism, glows and gradient text. Every page supports **light and dark** themes. Dark is the default.

### 4.1 Brand colors

| Role | Hex | Notes |
|---|---|---|
| **Primary / brand gold** | `#f59e0b` | Buttons, active states, highlights, "Runway" in the logo |
| Gold dark (gradient end, light-theme accent) | `#d97706` | Primary buttons use `linear-gradient(135deg, #f59e0b, #d97706)` with **black text** |
| Gold light | `#fbbf24` | Gradient text, progress bars |
| Gold scale | `#fffbeb #fef3c7 #fde68a #fcd34d #fbbf24 #f59e0b #d97706 #b45309` | Defined as `--color-gold-50…700` |
| Purple | `#8b5cf6` | Teacher agent, Linear Structures, space complexity |
| Cyan | `#06b6d4` | Assessment agent, AI messages, Trees, hero badge |
| Green | `#10b981` | Feedback agent, success, "Easy", visited, sorted, Run button |
| Pink | `#ec4899` | Learning Path agent, Advanced |
| Red | `#ef4444` | "Hard", errors, streak flame, sign out |
| Bronze | `#cd7f32` | Bronze Badge reward tier |

**Difficulty colors:** Easy `#10b981` · Medium `#f59e0b` · Hard `#ef4444`. Backgrounds use the same colors at 12% alpha.

**Agent colors:** Orchestrator `#f59e0b` · Teacher `#8b5cf6` · Assessment `#06b6d4` · Feedback `#10b981` · Learning Path `#ec4899` · Hint (Learn page) `#f59e0b`

**Language colors (compiler):** C++ `#659ad2` (badge `#00599C`) · Python `#ffd343` (badge `#3776AB` with `#FFD43B` text) · Java `#f89820` (badge `#E76F00`) · JavaScript `#f7df1e` (badge `#F7DF1E` with black text)

### 4.2 Surface colors per theme

Each page defines its own tokens. They are close to each other but **not unified** (see §21).

| Token | Dark | Light |
|---|---|---|
| Page bg (dashboard/visualizer/profile) | `#070d1b` | `#f4f6f9` |
| Page bg (landing) | `#020b18` | `#f4f6fa` |
| Page bg (topics) | `#080810` | `#f4f6f9` |
| Body bg set by ThemeContext | `#070d1b` | `#f4f6f9` |
| Card | `rgba(11,19,38,0.95)` (landing `rgba(3,14,30,0.95)`, topics `rgba(255,255,255,0.03)`) | `rgba(255,255,255,0.97)` / `#ffffff` |
| Border | `rgba(255,255,255,0.07)` | `rgba(15,23,42,0.09)` |
| Text primary | `#f0f4ff` / `#ffffff` | `#0f172a` |
| Text secondary | `#7d8ba3` / `#64748b` / `#6b7280` | `#64748b` / `#475569` |
| Card shadow | none | `0 2px 12px rgba(0,0,0,0.06)` |

**Learn workspace (VS Code palette)**

| Token | Dark | Light |
|---|---|---|
| bg | `#12131f` | `#f8f8f8` |
| sidebar | `#0d0e1a` | `#f0f0f0` |
| activity bar / title bar / status bar | `#0a0b16` | `#e8e8e8` / `#dddddd` / **`#007acc` (VS Code blue)** |
| tab bar | `#0c0d18` | `#ececec` |
| border / border2 | `#1e2035` / `#252640` | `#dde0e8` / `#c8ccd6` |
| input bg | `#0c0d1c` | `#f5f5f5` |
| selection highlight | `#094771` | `#dce9f5` |
| hover | `#1e2035` | `#e8e8ec` |
| AI msg / user msg | `#0e1525` / `#151628` | `#ffffff` / `#f0f4ff` |
| text 1/2/3 | `#d4d4d4` / `#8b8fa8` / `#555570` | `#1e1e1e` / `#555566` / `#999aaa` |
| editor bg | `#0b0c18` | `#fbfbfc` |

**Auth pages:** always a dark page with an indigo radial glow (`rgba(67,56,202,0.42)`), a white form panel and indigo focus rings (`#6366f1`). The auth pages **ignore the theme toggle**.

### 4.3 Typography

| Use | Font | Details |
|---|---|---|
| Body/UI | **Inter** | weights 300–900 |
| Code, terminal, Learn workspace chrome | **JetBrains Mono** (fallback Consolas) | The whole Learn page uses mono as its base font |
| Logo wordmark, auth headings | **Playfair Display** (serif) | Navbar logo 17px/700; auth H1 weight 400; auth left panel heading weight 300 |

**Scale examples:** Landing H1 `clamp(46px, 6.5vw, 84px)`, weight 900, letter-spacing −2.5px, line-height 1.02 · Section H2 `clamp(28px, 3.5vw, 50px)`/900 · CTA H2 `clamp(36px, 5.5vw, 72px)` · Dashboard H1 26px/900 · Card titles 15–16px/700 · Uppercase eyebrow labels 10–12px/700, letter-spacing 0.1–0.15em · Footer watermark `clamp(72px, 15.5vw, 250px)`/900.

### 4.4 Shapes and effects
- Radius: pills `999px` (navbar, buttons, badges), cards `14–20px`, small elements `8–12px`. Learn workspace uses tight `3–6px`. shadcn `--radius: 0.625rem`.
- **Glassmorphism:** `backdrop-filter: blur(20px)` on navbar, dropdowns and badges.
- **Glows:** `box-shadow: 0 0 20–60px rgba(245,158,11,0.3–0.6)` on gold elements. Colored drop-shadows on SVG nodes.
- **Gradient text:** `.gold-text` (static 135° `#fbbf24 → #f59e0b → #d97706`) and `.gold-text-animated` (300% background, 3s `gradientShift` loop).
- **Background decoration:** blurred orbs (600–700px circles, blur 120px, opacity 0.04–0.07), radial gradient glows, a 60px grid overlay, rising cyan particles.
- Custom webkit scrollbar: 6px, thumb `#2a2a4a`, gold on hover.
- Color-tinted "chip" pattern used everywhere: `background: ${color}10–14`, `border: 1px solid ${color}20–30`, `color: ${color}`.

### 4.5 Global CSS utility classes (`globals.css`)
`.glass`, `.glass-gold`, `.gold-text`, `.gold-text-animated`, `.glow-gold`, `.glow-gold-text`, `.glow-purple`, `.grid-bg` (60px gold grid), `.chat-user`, `.chat-ai`, `.progress-bar`, `.dsa-canvas`, `.animated-underline`, `.orb`, `.typing-dot` (3-dot bounce, delays 0/0.2/0.4s), `.shimmer-effect`.

**Keyframes:** `fadeIn`, `slideUp`, `glowPulse`, `float`, `shimmer`, `gradientShift`, `typing`, `pulse-ring`. Tailwind animate tokens: `animate-fade-in`, `slide-up`, `glow-pulse`, `float`, `shimmer`, `spin-slow`.

### 4.6 Motion language
- **Page transition:** every route fades in (opacity 0→1, 0.3s, `template.tsx`). It uses opacity only, so `position: fixed` stays intact.
- **Route progress bar:** a 2.5px gold gradient bar sweeps across the top on every navigation (0→62%→100% over 0.55s, then fades out). It has a gold glow and does not show on first load.
- Entrance: staggered fade+rise (`y: 16–40 → 0`), 0.08s delay steps.
- Hover: `scale 1.03–1.08`, `y: -2…-6`, glow intensifies. Tap: `scale 0.92–0.97`.
- Navbar active pill: a shared-layout "sliding pill" (`layoutId="nav-pill"`, spring stiffness 500 / damping 38).
- Progress bars and rings animate from 0 on mount (1–1.5s easeOut).
- Pulsing status dots (`animate-pulse`): "Live", "Active", "Online".

### 4.7 Iconography
Lucide icons throughout, mostly 11–24px. Icons sit inside rounded, color-tinted square containers (`40×40`, radius 10, `${color}14` bg, `${color}25` border).

---

## 5. Global shell

### 5.1 Root layout (`app/layout.tsx`)
`<html lang="en">` → loads Google Fonts → `<body class="antialiased" overflowX hidden>` → `AuthProvider` (fake session) → `ThemeProvider` → `RouteProgress` → page.

### 5.2 Theme system (`context/ThemeContext.tsx`)
- `useTheme()` → `{ isDark, toggleTheme }`. Default is **dark**.
- Persisted in `localStorage["dsa-theme"]` (`"dark" | "light"`).
- Sets `<html data-theme="dark|light">` and inline body bg/text color (`#070d1b`/`#e2e8f0` dark, `#f4f6f9`/`#0f172a` light).
- Every page reads `isDark` and picks its own token values inline.

### 5.3 Navbar (`components/layout/Navbar.tsx`)
Used on Landing, Dashboard, Topics, Visualizer and Profile.

**Layout:** a **floating pill**, `position: fixed`, `top: 14px`, centered, `width: calc(100% - 48px)`, `max-width: 1152px`, `height: 52px`, `border-radius: 999px`, glass blur 20px. On mount it slides down (`y: -80 → 0`, 0.5s).

**Scroll state:** past 20px scroll it becomes more opaque with a stronger border and shadow.
- Dark: bg `rgba(4,9,22,0.68)` → `0.90`, border `rgba(255,255,255,0.11)` → `0.14`
- Light: bg `rgba(255,255,255,0.88)` → `0.97`

**Left: logo wordmark.** "DSA" plus **"Runway"** in gold, Playfair Display 17px/700. Links to `/`.

**Center: nav items** (desktop ≥768px). 13px text, active item 600 weight in gold. A **sliding pill** follows the hover and rests on the active route when nothing is hovered. The active pill is gold-tinted, the hover pill white-tinted.

**Right (desktop):**
1. **Theme toggle.** 32px round button showing Sun (in dark) or Moon (in light), with a rotate+scale icon swap animation.
2. If logged in (always, in demo): **avatar button**, 34px circle, gold gradient, black initials (from the display name, max 2 letters). Clicking opens a **dropdown** (200px min width, radius 14, glass) with:
   - Header: 36px avatar, display name (bold), email
   - **Profile Settings** (User icon) → `/profile`
   - **Dashboard** (Settings icon) → `/dashboard`
   - divider
   - **Sign Out** (LogOut icon, red text, red hover bg)
   - Closes on outside click.
3. If logged out (not reachable in demo): **Log In** (outlined pill) → `/login` and **Start Learning** (gold gradient pill) → `/learn`.

**Mobile (<768px):** theme toggle + hamburger (Menu/X). The menu is a dropdown card (fixed, top 74px, radius 22, glass) listing all nav items (active one gold-tinted) and a full-width **Start Learning** gold button.

**Display name resolution:** `localStorage.user_display_name` → session name → email prefix → "User".

---

## 6. Page: Landing (`/`)

Full-width marketing page. Theme tokens: page bg `#020b18`/`#f4f6fa`. Content width `max-width: 1152px`, `padding: 0 24px`.

### 6.1 Hero (min-height 100vh)
- **Parallax:** the hero moves up 60px over the first 30% of page scroll.
- **Background layers:** (1) three radial glows: cyan bottom-left, purple top-right, deep blue bottom; (2) a 60px grid overlay; (3) **15 rising cyan particles** (2px dots floating up 600px, fading, looping).
- **Badge pill (cyan):** Sparkles icon + "**AI-Powered DSA Tutoring — Now Live**" + a pulsing green dot.
- **H1** (3 lines): "Your Smart" / "**Learning**" (animated gold gradient) / "*Companion*" (italic 800).
- **Subtext:** "Practice DSA with an AI tutor that teaches like a mentor — Socratic questioning, live visualizations, and personalized learning paths."
- **CTAs:**
  - **Start Free Session** (gold gradient pill, Play icon + ArrowRight icon, glow) → `/learn`
  - **See Visualizer** (glass outlined pill, cyan Code2 icon) → `/visualizer`
- **Mini stats row** (gold gradient numbers, vertical dividers): **5** AI Agents · **20+** DSA Topics · **100%** Curriculum Aligned · **∞** Personalized
- **Product preview card** (max 900px, radius 20, cyan border glow), styled like an app window:
  - Title bar: macOS traffic lights · `dsarunway.app — Agent Session` (mono) · pulsing green "Active"
  - **Left column, a fake chat that animates in sequence:**
    1. AI (cyan bot avatar): "Let's explore **Linked Lists**. What's the key difference vs arrays in memory?"
    2. User (gold border, indented, appears at 1.2s): "Arrays are contiguous in memory, linked lists use pointers?"
    3. AI (green sparkles avatar, at 2.0s): "Exactly! **Great reasoning.** What does that mean for O(1) insertion?"
    4. Typing dots + "AI thinking..." (at 2.8s)
  - **Right column:**
    - "LIVE VISUALIZATION" label + an animated linked list `12 → 8 → 23 → 5 → null` (gold circles pop in one by one)
    - "GRAPH TRAVERSAL" label + an animated SVG graph A, B, C, D with 5 edges drawing in
  - **Floating agent badge** (xl screens, top-right, overlapping the card edge): cycles through the 5 agents every 2s, each in its own color with a pulsing dot, name + "Agent" and a description.
- **Scroll cue:** "SCROLL TO EXPLORE" + a bouncing cyan gradient line.

### 6.2 Stats section
4 cards (2 columns on mobile, 4 on desktop), GSAP stagger reveal on scroll. Each card has a 52px gold-tinted icon tile, a 40px gold gradient number and a label:
- Bot icon, **5**, Specialized AI Agents
- BookOpen icon, **20+**, DSA Topics Covered
- Award icon, **100%**, Curriculum Aligned
- Sparkles icon, **∞**, Personalized Sessions

### 6.3 Features: "Why DSARunway"
- Cyan eyebrow pill "WHY DSARUNWAY"
- H2: "Everything you need to **master DSA**" (gold)
- Sub: "Built for engineering students who want more than just answers — a system that teaches you to think."
- 6 feature cards (grid 1/2/3 columns, GSAP stagger, hover lifts with a colored glow):

| Icon | Title | Description | Color |
|---|---|---|---|
| Brain | Multi-Agent AI Architecture | 5 specialized agents — Teacher, Assessment, Feedback, Learning Path & Orchestrator — collaborate to deliver structured DSA tutoring. | gold |
| GitBranch | Live DSA Visualizations | Watch algorithms execute step-by-step with animated linked lists, trees, graphs, and sorting algorithms. | purple |
| Upload | Multimodal Input | Upload handwritten solutions, diagrams, PDFs. Talk to your tutor via voice. Get instant structured feedback. | cyan |
| Target | RAG-Powered Accuracy | Retrieval-Augmented Generation ensures every response is grounded in your DSA syllabus — zero hallucinations. | green |
| TrendingUp | Persistent Learner Profile | Tracks mastery levels, recurring mistakes, and conceptual gaps across sessions for true personalization. | pink |
| Zap | Socratic Teaching Style | Guides with questions instead of giving answers. Encourages deep reasoning and problem-solving skills. | gold |

### 6.4 Architecture: "5 AI Agents, One Goal"
Two-column layout.
- **Left:** eyebrow "ARCHITECTURE", H2 "5 AI Agents, **One Goal**", sub "Our multi-agent orchestrator routes your queries to specialized agents — each trained with a specific pedagogical role.", then 5 agent rows (colored dot tile, "{Name} Agent", description, chevron; slides right on hover):
  - Orchestrator: "Routes & coordinates all agents"
  - Teacher: "Delivers DSA content"
  - Assessment: "Evaluates understanding"
  - Feedback: "Explains mistakes"
  - Learning Path: "Recommends next topics"
- **Right: orbital diagram** (340×340). A central pulsing gold circle (96px, Brain icon, "Orchestrator") sits inside a dashed orbit ring. The 4 other agents are 68px colored circles at 90° intervals, each gently pulsing, connected to the center by dashed colored spokes.

### 6.5 Curriculum
Eyebrow "CURRICULUM", H2 "Full DSA **Curriculum** Coverage", then 16 topic pills that pop in with a stagger and scale on hover:
Arrays · Linked Lists · Stacks · Queues · Trees · Graphs · Heaps · Hashing · Sorting · Searching · Dynamic Programming · Recursion · Backtracking · Greedy · Divide & Conquer · Bit Manipulation

### 6.6 CTA with a video background
- `typing.mp4` plays as a looping, muted, autoplaying, blurred (3px), darkened background, with gradient fades into the page bg at top and bottom and a centered gold glow.
- Gold pill: Sparkles + "**Your Journey Starts Here**"
- H2: "Ready to master **DSA?**"
- Sub: "Join thousands of engineers learning DSA the smarter way — with a tutor that adapts to you."
- Buttons: **Start Free Session** → `/learn`, **View Dashboard** (BarChart3 icon) → `/dashboard`
- Trust row: ★ Curriculum-Aligned | 👥 Multi-Agent AI | ≡ RAG-Powered

### 6.7 Footer
- A card (radius 20) with 4 auto-fit columns:
  1. **Brand:** gold gradient square with a Brain icon, "DSA**Runway**", blurb: "Learn DSA through Socratic AI tutoring, live visualizations, and personalized learning paths — built by the DSARunway team at Thapar Institute."
  2. **Learn:** AI Tutor Session · Algorithm Visualizer · DSA Topics · Progress Dashboard
  3. **DSARunway:** Home · Learner Login · Create Account · My Profile
  4. **Socials:** YouTube, Twitter, Instagram, LinkedIn (44px rounded icon buttons, `href="#"`) + "© 2025–26 DSARunway. All rights reserved." + team names
- **Giant watermark:** "DSARunway" at up to 250px, filling the width, with a gradient text fill fading from gold to purple to transparent, pushed slightly below the fold.

---

## 7. Page: Dashboard (`/dashboard`)

Width 1152px. Navbar plus a 72px spacer. **All numbers are mock data except the DSR points and the date.**

### 7.1 Header
- H1 "Welcome back, **{displayName}**" (name in gold; falls back to "there")
- Sub: "Continue your DSA journey — you're making great progress!"
- **Date chip** (Calendar icon, formatted date like "Nov 28, 2026", sliders icon). Clicking opens a native date picker (an invisible `<input type="date">` overlay). A chosen date persists in `localStorage["dsr-dash-date"]`; picking today clears it.
- **Resume Learning** gold button (Play icon) → `/learn`

### 7.2 Top stat cards (4 columns)
Each card: colored icon tile, a trend pill top-right (green if trending up), a 30px number and a label.

| Label | Value | Pill | Icon/color |
|---|---|---|---|
| DSR Points | **real** (from the DSR store) | "+1 daily visit" when awarded on this load, otherwise "visit counted ✓" | Star / gold |
| Day Streak | 12 | Personal best! | Flame / red |
| Topics Done | 8/20 | 40% complete (neutral) | BookOpen / purple |
| Avg Score | 84% | ↑ 6% this week | BarChart3 / green |

Visiting the dashboard awards **+1 DSR once per day**.

### 7.3 DSA Progress (full width)
- Title (TrendingUp icon) + "View all ›" → `/topics`
- **Overall Progress** bar: 54%, gold gradient, animated
- 2-column grid of topic bars (name, mastery badge, % in topic color, animated bar):
  - Arrays 92% Expert (green) · Linked Lists 78% Advanced (gold) · Stacks & Queues 65% Intermediate (purple) · Trees 45% Learning (cyan) · Graphs 30% Beginner (pink) · Dynamic Programming 12% Novice (gold)

### 7.4 Charts row (2 columns)
- **Monthly Learning Activity:** an SVG area chart (gold line, gold gradient fill fading down, 12 points `[28,45,30,62,55,80,70,88,65,75,90,72]`, dot on the last point), x-labels Oct–Mar, a pill "Last 6 Months ↓" (decorative).
- **Topic Distribution:** an SVG donut (Easy 18 green, Medium 22 gold, Hard 10 red), center "**50** problems", legend on the right, pill "By Difficulty ↓" (decorative).

### 7.5 Lower grid (main column + 380px sidebar)
**Recent Sessions** (table, Clock icon in purple). Columns: Topic · Agent · Date · Score.

| Topic | Type | Agent | Date | Score |
|---|---|---|---|---|
| Reverse a Linked List | Problem | Teacher Agent | Feb 23 · 10:30 AM | 95% |
| BFS vs DFS | Concept | Assessment Agent | Feb 22 · 3:15 PM | 88% |
| Stack using Queue | Problem | Feedback Agent | Feb 21 · 6:00 PM | 72% |
| Binary Search Tree | Concept | Teacher Agent | Feb 20 · 2:45 PM | 81% |
| Merge Sort | Problem | Assessment Agent | Feb 19 · 11:00 AM | 90% |
| Hash Maps | Concept | Teacher Agent | Feb 18 · 9:30 AM | 77% |

Each row has a colored bot icon tile and a type badge. Score color: ≥85 green, ≥70 gold, otherwise red. Rows slide in with a stagger.

**Sidebar:**
1. **Overall Progress ring:** a 110px circular progress (gold gradient stroke with glow) at 54% "Complete", "8 of 20 DSA topics mastered", and 3 mini tiles: Easy 18 / Medium 22 / Hard 10.
2. **AI Recommends** (Sparkles): Merge Sort (Medium · 20 min) and Graph BFS (Hard · 35 min) are unlocked. Dijkstra's Algorithm (Hard · 45 min) and DP — Knapsack (Hard · 40 min) are **locked** (45% opacity, Lock icon, not-allowed cursor).
3. **Quick Actions** (2×2 grid): Ask Tutor (MessageSquare) → `/learn` · Visualize (Code2) → `/visualizer` · All Topics (BookOpen) → `/topics` · Progress (BarChart3) → `/dashboard`

### 7.6 Achievements (6 columns)
Header pill "3 / 6 earned". Each tile: icon tile, title, description, and a check (earned) or an empty circle. Unearned tiles are dimmed to 45%.
- ✅ First Steps (Complete first session, Target) · ✅ Array Master (90%+ in Arrays, Zap) · ✅ Streak Keeper (7-day streak, Flame)
- ⭕ Graph Explorer (Complete all Graph topics, Globe) · ⭕ DP Warrior (Solve 10 DP problems, Trophy) · ⭕ Speed Coder (Solve in under 5 min, Timer)

### 7.7 DSR Rewards
- Gift icon + "DSR Rewards" + a gold pill "**{points} DSR**"
- Earning-rule chips on the right: "Daily visit **+1**" · "Solve a problem **+10**" · "Watch a lesson **+10**"
- Sub: "Earn DSR by showing up and practicing — spend streaks, unlock sheets."
- 4 reward tier cards (auto-fit, min 220px): icon tile, title, Lock or Check, description, progress bar (gold, or green when unlocked), and "x / y DSR" or "Unlocked ✓". See §13.

### 7.8 Learning Streak heatmap (GitHub style)
- Flame icon (red) + "Learning Streak"
- Right side: "Total active days: **N**", "Max streak: **N**", a **range select** ("Last 12 months" / current year / previous year) and a big red "🔥 12 days"
- Grid: 52+ weeks × 7 days, 14px cells, 3px gap, radius 3.5. Month labels on top; Mon/Wed/Fri labels on the left.
- 5 intensity levels: dark mode `rgba(255,255,255,0.05)`, then gold at 25%, 45%, 70%, and solid `#f59e0b`. The last 12 days are forced active with a faint red outline (the "current streak").
- Tooltip (native title): "{n} activities · {date}"
- Legend: Less ▢▢▢▢▢ More, plus "Keep going! You're 2 days away from your longest streak."
- The activity data is **deterministic placeholder** data generated from the date (it will come from the backend later).

---

## 8. Page: Learn workspace (`/learn`)

The flagship screen. A **full-viewport (100vh) VS Code / Bloop-style IDE** with **no Navbar**. The whole page uses JetBrains Mono as its base font. It has **two modes**, switched from the activity bar:
- **Chat mode** (the "Agents" and "Search" views): AI tutor chat
- **Code mode** (the "Compiler" view): code editor and terminal

### 8.1 Layout overview
```
┌───────────────────────────── Title bar (32px) ─────────────────────────────┐
│● ● ●        linked-lists.dsa — Teacher Agent — DSARunway     ▣Dashboard ⌂Home│
├──┬──────────────┬──────────────────────────────────────────┬──────────────┤
│A │ Sidebar      │ Tab bar (36px)                            │ Right panel  │
│c │ (248px,      ├──────────────────────────────────────────┤ "Outline"    │
│t │ collapsible) │ Breadcrumb / toolbar                      │ (232px, xl+, │
│. │              ├──────────────────────────────────────────┤ chat only)   │
│b │              │ Chat messages  OR  Code editor            │              │
│a │              │                                           │              │
│r │              ├──────────────────────────────────────────┤              │
│48│              │ Chat input bar  OR  Terminal panel        │              │
├──┴──────────────┴──────────────────────────────────────────┴──────────────┤
│ Status bar (24px)                                                          │
└────────────────────────────────────────────────────────────────────────────┘
```

### 8.2 Title bar (32px)
- Left: macOS traffic lights. **Red links to `/` ("Go home")**; yellow and green are decorative.
- Center:
  - Chat mode: `{topic-slug}.dsa` (in the category color) — `{Agent} Agent` — `DSARunway`
  - Code mode: `{filename}` (in the language color) — `Compiler` — `DSARunway`
- Right: small text buttons **Dashboard** (LayoutDashboard icon) → `/dashboard` and **Home** → `/`

### 8.3 Activity bar (48px, vertical)
- Top: **Compiler** (FileCode) · **Agents** (Bot) · **Search** (Search). The active one gets a 2px gold left indicator. Clicking the active view again collapses the sidebar.
- Bottom: **Dashboard** link (LayoutDashboard) · **Settings** (decorative)

### 8.4 Sidebar (248px, animates width open/closed)
Header: uppercase view name ("COMPILER" / "AGENTS" / "SEARCH") + an X to close.

**A) Agents view (chat mode)**
- "ACTIVE AGENTS" list, 4 selectable agents. The active one is color-tinted with a dot.
  - **Teacher** (BookOpen, purple): "Explain concepts"
  - **Assess** (Target, cyan): "Quiz & evaluate"
  - **Feedback** (BarChart3, green): "Review mistakes"
  - **Hint** (Lightbulb, gold): "Guided nudge"
- Divider
- **Curriculum file tree:** folder "dsa-curriculum" (an accordion, one category open at a time; folder icons `#dcb67a`). Topics show as `{slug}.dsa` files with a colored dot icon (Bloop style). The selected topic gets the VS Code blue highlight.
  - **Fundamentals** (gold): Arrays, Strings, Basic Recursion, Advanced Recursion, Bit Manipulation
  - **Linear Structures** (cyan): Linked Lists, Stacks, Queues, Deque
  - **Trees** (green): Binary Trees, BST, AVL Trees, Heaps, Tries
  - **Graphs** (purple): BFS / DFS, Shortest Path, Topological Sort, MST
  - **Algorithms** (gold): Sorting, Searching, Divide & Conquer, Greedy
  - **Advanced** (pink): Dynamic Programming, Backtracking, Segment Trees
  - Default: Linear Structures expanded, **Linked Lists** active

**B) Compiler view (code mode)**
- Folder header "PLAYGROUND" with a **+ (New file)** button
- File list: language badge icon + filename. Hover reveals a trash icon (deletes the file). The active file is highlighted.
- **New file inline input** (placeholder `two-sum.py`). Enter creates the file, Esc cancels, blur on empty cancels. Validation: the name must be unique and end in `.cpp/.cc/.cxx/.py/.java/.js/.mjs`; otherwise the input gets a red border and the message "Use a unique name ending in .cpp / .py / .java / .js".
- **LAST RUN card** (Timer icon): green tint after success, red after failure. Shows "✓ Success" or "✗ Exit N", **Runtime (ms)**, **File** and **Runner: wandbox vm**. Empty state: "Run a file to see runtime and exit status here."
- **COMPLEXITY card** (Gauge icon, gold tint, labelled "static estimate"): **Time** (gold, mono) and **Space** (purple, mono) for the open file, plus bullet hints. See §8.10.

**C) Search view (chat mode)**
- Search input "Search topics & files..." with a clear (X) button
- Empty: "Search across DSA topics and playground files"
- Results grouped as **"TOPICS · n"** (click → selects the topic, expands its category, switches to the Agents view) and **"PLAYGROUND · n"** (matches file name **or file content**; click → opens the file in Code mode)
- No results: `No matches for "{q}"`

### 8.5 Tab bar (36px)
- Chat mode: one tab per agent, `teacher.dsa`, `assess.dsa`, `feedback.dsa`, `hint.dsa`, with the agent icon. The active tab has a 1.5px top border in the agent color. A "+" at the end.
- Code mode: one tab per **open file** (language badge + name + × close button). The active tab has a top border in the language color. "+" opens the new-file input.

### 8.6 Breadcrumb / toolbar
- Chat mode (26px): 📖 DSA › {Category} › • `{topic}.dsa`
- Code mode (38px): Playground › `{filename}`, plus on the right:
  - **Reset** (RefreshCw, outlined): restores the starter code for that language
  - **Run** (green gradient `#10b981→#059669`, Play icon). While running: dark green with a spinner and "Running...". Disabled when no file is open.

### 8.7 Chat mode: messages area
- **Initial AI message** (Orchestrator, gold): "Hello! I'm your DSARunway tutor. I use a Socratic approach — I'll guide you with questions rather than giving direct answers, helping you build genuine understanding. What topic would you like to explore today? You can also upload a document, image of your handwritten solution, or speak to me!"
- **Quick Start prompts** (shown only before the first user message, label `// Quick Start`). Clicking one fills the input:
  - "Explain Linked Lists with an example" · "How does BFS differ from DFS?" · "I'm stuck on a DP problem — help?" · "Quiz me on Binary Trees" · "What's the time complexity of merge sort?"
- **Message layout:** a 28px avatar (AI: Bot icon tinted in the agent color; user: User icon on dark navy with a gold border). User messages are right-aligned (row-reverse). Max width 78%. AI messages show an uppercase "{AGENT} AGENT" label in the agent color.
  - AI bubble: `msgAi` bg with a faint cyan border. User bubble: `msgUser` bg with a faint gold border.
  - Under each AI message: 👍 👎 🔊 ↻ icon buttons (decorative) and a timestamp.
- **Mini markdown renderer:** a full-line `**bold**` becomes a heading paragraph; `- ` becomes a bullet (mono); `1.` becomes a numbered line; inline `**bold**` and inline `` `code` `` (gold on a gold-tinted chip) are supported.
- **CodeBlock** component: header with the language label "python" and a **Copy** button (shows "Copied!" for 2s), then a mono `<pre>`.
- **Typing indicator:** agent-tinted bot avatar + 3 cyan bouncing dots + "thinking...".
- **Drag and drop overlay:** dragging a file over the chat shows a full-screen dimmed blur overlay with a dashed gold box, FileText icon, "Drop your file here" and "PDF, image, or document". Dropping currently does nothing.
- Auto-scrolls to the newest message.

**Tutor responses are currently canned (no backend).** Sending waits **1.8s**, then replies with a fixed response for the selected agent:
- **Teacher:** a Socratic question about the mental model of Linked Lists vs arrays, with 3 numbered thinking prompts
- **Assess:** a multiple-choice quiz: "Given 1→2→3→4→5, time complexity to access the 3rd element?" A) O(1) B) O(log n) C) O(n) D) O(n²)
- **Feedback:** "What you got right / Where to refine" explanation + a **Python code block** (Node class + `get_element` traversal)
- **Hint:** a gentle nudge ("when you call `head.next`… find the 5th person in a chain…")

### 8.8 Chat mode: input bar
- Status line: "▶ {Agent} Mode" (agent color) · {active topic} · "⏎ send ⇧⏎ newline"
- Attachment buttons (decorative): 📎 Attach file (gold hover) · 🖼 Upload image (purple hover) · 📄 Upload PDF (cyan hover)
- Auto-growing textarea (34→120px), placeholder "Ask {Agent} Agent about {Topic}...". The focus border takes the agent color.
- 🎤 Voice input button (decorative)
- **Send** button: gold gradient when there is input, dimmed and disabled otherwise. Enter sends, Shift+Enter adds a newline.

### 8.9 Chat mode: right "Outline" panel (232px, only on xl screens)
Header "OUTLINE" + Brain icon. Collapsible-looking sections (static content, about Linked Lists):
1. **Concept Summary:** Node structure · Head pointer · Traversal · Insertion · Deletion (dots in the agent color)
2. **Complexity table:** Access O(n)/O(1) · Search O(n)/O(1) · Insert (head) O(1)/O(1) · Insert (tail) O(n)/O(1) · Delete O(n)/O(1). Time in gold, space in purple, with a legend.
3. **Code Skeleton:** Python `class Node` / `class LinkedList` snippet
4. **Pro Tip** (gold card, Lightbulb): "Draw the linked list on paper while coding. Visualizing pointer changes prevents bugs."
5. **Switch Agent:** the 4 agents again, selectable

### 8.10 Code mode: editor
- **Line-number gutter** (46px) + a **syntax-highlighted editor**. The editor is a highlighted `<pre>` underlay with a transparent `<textarea>` on top. Font 13px, line height 21px. Caret color gold. No wrapping.
- **Zero-dependency syntax highlighter** with a VS Code palette:
  - Dark: keyword `#c586c0`, type `#569cd6`, string `#ce9178`, comment `#6a9955`, number `#b5cea8`, function call `#dcdcaa`, Class `#4ec9b0`, default `#d4d4d4`
  - Light: `#af00db`, `#0000ff`, `#a31515`, `#008000`, `#098658`, `#795e26`, `#267f99`, `#1f2328`
  - Per-language keyword and type sets for C++, Python, Java and JS. Also handles `#include` preprocessor lines, block comments, triple-quoted strings and template literals.
- **VS Code-like editing behaviour:**
  - Tab inserts 4 spaces; Shift+Tab outdents
  - **Ctrl/Cmd+Enter runs the file**
  - Enter auto-indents (keeps the current indent, adds a level after `{ ( [ :`). Enter between `{}` puts the closer on its own line.
  - Auto-closes pairs `() [] {} "" '' ``` ` ```` and wraps a selection when typing an opener
  - Typing a closer that is already next steps over it
  - Backspace removes an opener together with its empty closer; in leading whitespace it removes a whole indent level
- **Empty state** (no file open): FileCode icon, "No file open", "Pick a file from the sidebar, or create your own with **+**"
- Edits **auto-save** to localStorage.

**Starter files (4 seeds):**

| File | Language | Demo program |
|---|---|---|
| `main.cpp` | C++ (`g++ main.cpp -o main && ./main`) | Binary search on `{2,5,8,12,16,23,38,56,72,91}`, prints "Index of 23 -> 5" |
| `main.py` | Python (`python3 main.py`) | Linked list `12 -> 8 -> 23 -> None` traversal |
| `Main.java` | Java (`javac Main.java && java Main`) | Stack push 1–5 then pop, prints "Popping: 5 4 3 2 1" |
| `main.js` | JavaScript (`node main.js`) | Two Sum with a Map, prints `[0, 1]` |

New files start with a header comment: `// {name} — DSARunway playground` (Python uses `#`).

**Static complexity estimator** (heuristic):
- Measures loop nesting by indentation (`for`/`while`), detects recursion (a function calling itself in its own body, for both Python and C-like languages), and looks for sort calls, halving (`/2`, `>>1`, `//2`) and linear allocations (vector, list, dict, Map, Set, ArrayList, …).
- Time: recursion → "O(2ⁿ) worst-case"; 3+ nested loops → O(n³); 2 → O(n²); a sort → O(n log n); 1 loop with halving → O(log n); 1 loop → O(n); otherwise O(1).
- Space: O(1); O(n) when it allocates; "O(n) stack" for recursion.
- Hints such as "Recursion detected — actual bound depends on the recurrence", "Sorting call dominates", "Halving loop — logarithmic search", "2 nested loops", "Linear auxiliary storage allocated", "Recursive call stack".

### 8.11 Code mode: terminal panel (VS Code style)
- **Resizable:** drag the top edge (120–560px, default 230px); double-click resets it.
- **Panel tabs:** **PROBLEMS** (red count badge = number of error lines from the last run) · **OUTPUT** · **TERMINAL**. The active tab gets a bottom border in the theme's "ok" color.
- Hint text "wandbox cloud · type 'help'"
- Right side: **theme switcher button** (Palette icon + theme name; clicking cycles themes) and **Clear** (trash icon)
- **4 terminal themes**, persisted in `localStorage["dsr-term-theme"]`:

| Theme | bg | border | cmd | out | err | sys | ok |
|---|---|---|---|---|---|---|---|
| Midnight (default) | `#0d1117` | `#21262d` | `#f2cc60` | `#e6edf3` | `#ff7b72` | `#8b949e` | `#3fb950` |
| Dracula | `#282a36` | `#44475a` | `#ffb86c` | `#f8f8f2` | `#ff5555` | `#6272a4` | `#50fa7b` |
| Paper (light) | `#fffdf5` | `#e8e4d5` | `#b45309` | `#1f2937` | `#dc2626` | `#6b7280` | `#047857` |
| Matrix | `#010b01` | `#0c2b0c` | `#facc15` | `#22c55e` | `#f87171` | `#15803d` | `#4ade80` |

- **PROBLEMS pane:** "{file} — last run" followed by "⚠ {error line}" items, or "No problems have been detected in the playground."
- **OUTPUT pane:** "> {file} · {ms}ms · exit {code}" + stdout (or "(no output)"), or "Run a file to see its program output here."
- **TERMINAL pane:** an interactive shell
  - Welcome line: "DSARunway Terminal — type 'help' for commands · Ctrl+⏎ runs the open file"
  - Prompt: `dsr@runway` (green) `:` `~/playground` (cmd color) `$`
  - ↑/↓ command history. Clicking anywhere focuses the input.
  - Line types are colored: cmd / out / err / sys. Lines starting with "✓" or "+10" use the ok color.
  - While running: spinner + "compiling & running in the cloud..."
  - **Commands:**

| Command | Behaviour |
|---|---|
| `help` | Lists all commands |
| `run [file]` | Compile and run (defaults to the open file) |
| `g++` / `gcc <file>` | Run a C++ file |
| `python3` / `python` / `py <file>` | Run a Python file |
| `javac` / `java <file>` | Run a Java file |
| `node <file>` | Run a JS file |
| `./main`, `./a.out` | Re-run the open file |
| `ls`, `dir` | List playground files |
| `cat <file>` | Print a file |
| `touch <file>` | Create a file (validates the extension) and open it |
| `rm <file>` | Delete a file |
| `open <file>` | Open a file in the editor |
| `stdin [text]` | Set program input (`\n` = newline); `stdin` alone shows it; `stdin clear` clears it |
| `theme [name]` | Switch theme (midnight, dracula, paper, matrix), or cycle when no name is given |
| `clear`, `cls` | Clear the terminal |
| `echo`, `pwd` (`/home/dsr/playground`), `whoami` (`dsr-learner`), `date` | Shell niceties |
| anything else | "{cmd}: command not found — type 'help'" |

### 8.12 Running code (Wandbox integration)
1. On the first run, fetch `https://wandbox.org/api/list.json` once and pick the newest non-"head" compiler for each language (Python skips 2.7). Fallbacks: `gcc-13.2.0`, `cpython-3.14.0`, `openjdk-jdk-22+36`, `nodejs-20.17.0`.
2. POST `{ compiler, code, stdin }` to `https://wandbox.org/api/compile.json`. For Java, `public class` is rewritten to `class` because Wandbox names the file `prog.java`.
3. Print the command (`$ g++ main.cpp -o main && ./main`), then compiler errors (err), stdout (out), stderr (err), any signal, then "✓ finished in Xms · exit code 0" or "✗ exited with code N · Xms".
4. Update the Last Run card, Problems and Output.
5. **On success, award +10 DSR once per day** and print "+10 DSR earned — daily coding complete".
6. Network failure: "network error: … — check your connection and retry".

### 8.13 Status bar (24px)
- Left:
  - A mode chip tinted in the agent or language color: "{Agent} Agent" or "{Language} Playground"
  - ⚡ {active topic} (chat) or "Ready"/"Running..." (code)
  - A pulsing green **"Online"**
- Right: language ("Python" in chat mode, the current language in code mode) · "UTF-8" · "DSARunway" (faint gold)
- In light theme the status bar is **VS Code blue `#007acc`**.

---

## 9. Page: Topics (`/topics`)

Width 1400px. Navbar plus an 88px spacer.

### 9.1 Header
- Eyebrow "DSA CURRICULUM" (gold), H1 "All **Topics**", sub "{done} of {total} topics completed"
- **Progress widget** card (right): a 52px SVG ring animating to done/total, the % inside, and "6/30 Completed"

### 9.2 Search and filters
- Search input with an icon, "Search topics...", gold focus border
- Filter pills: **All** (Filter icon) · **done** · **todo** · **Easy** · **Medium** · **Hard**. The active pill fills with its color (Easy/done green, Medium gold, Hard red, All/todo gold) with black text.

### 9.3 Category sections
Each section has a header (colored icon tile, category name, "x/y done", a hairline to the right) and a **topic card grid** (`auto-fill, minmax(260px, 1fr)`).

| Category | Icon | Color | Topics (difficulty) |
|---|---|---|---|
| **Fundamentals** | Layers | gold | Basics (Easy), Pattern Printing (Easy), **Arrays (Easy, ✓ 92%)**, Basic Sorting Algorithms (Easy), **Strings (Easy, ✓ 88%)**, Basic Recursion (Easy), Binary Search (Medium), Advanced Recursion (Hard), Bit Manipulation (Hard) |
| **Linear Structures** | Zap | purple | **Linked Lists (Easy, ✓ 78%)**, **Stacks (Medium, ✓ 83%)**, Queues (Medium), Deque (Hard) |
| **Trees** | GitBranch | cyan | Binary Trees (Medium), Binary Search Tree (Medium), AVL Trees (Hard), Heaps (Hard), Tries (Hard) |
| **Graphs** | Network | green | BFS / DFS (Medium), Shortest Path (Hard), Topological Sort (Hard), MST (Hard) |
| **Algorithms** | Code2 | pink | Sorting (Medium), Binary Search (Medium), Sliding Window & Two Pointer (Hard), Divide & Conquer (Hard), Greedy (Hard) |
| **Advanced** | Brain | gold | Dynamic Programming (Hard), Backtracking (Hard), Segment Trees (Hard) |

30 topic cards in total (Binary Search appears twice). 4 are marked done.

**Topic card:**
- Name, difficulty badge, and a green ✓ if done
- **Done:** "Score" + % (category color) + an animated score bar, plus "{n} subtopics ›" if it has subtopics
- **Not done:** "📖 {n} subtopics" (or "{n} problems") + a **▶ Start** chip (category tint) → `/learn`
- Hover lifts with a category glow. Clicking toggles expansion.
- **Expanded, with subtopics:** the card spans the full row and shows subtopics grouped into **Easy / Medium / Hard** columns (difficulty badge + "{n} subtopics" + a divider). Each row: index number, title, and a **green glowing dot when lesson content has been authored** (tooltip "Lesson content authored"). Rows highlight on hover.
- **Expanded, without subtopics:** a "PROBLEMS" list of 3 sample problems (colored dot + name + ↗), each linking to `/learn`.

### 9.4 Empty state
Search icon + `No topics found matching "{search}"` + a **Clear filters** link.

### 9.5 Bottom CTA banner
Gold-tinted card: 📈 "Ready to level up?" / "Your AI tutor is waiting. Pick a topic and start learning." + **Visualize** (outlined gold) → `/visualizer` and **Start Learning ›** (gold gradient) → `/learn`.

---

## 10. Page: Visualizer (`/visualizer`)

Width 1400px. Navbar plus an 88px spacer. The header fades in with GSAP.

### 10.1 Header
Gold Zap icon tile + "DSA Visualizer" / "Watch algorithms run step-by-step"

### 10.2 Visualization selector (4-column card grid)

| Tab | Icon | Color | Description |
|---|---|---|---|
| Linked List | Layers | gold | Node traversal & pointer manipulation |
| Graph | Network | purple | BFS / DFS traversal |
| Binary Tree | GitBranch | cyan | Inorder / Preorder / Postorder |
| Sorting | BarChart2 | green | Bubble / Selection / Insertion |

The active card is tinted in its color with a glow. Switching crossfades the stage (AnimatePresence).

### 10.3 Stage card
Header: colored icon, title, description, and a green **"Interactive"** pill.

**A) Linked List**
- Controls: number input "Value" (Enter adds) · **+ Add Node** (gold) · **▶ Traverse** (purple) · ↺ reset · an operation pill "Traversing — O(n)" while running
- Visual: a "HEAD" label with a gold arrow pointing at a row of 64px rounded node boxes ("val", the value, "next→"), arrows between them, `[i]` index labels underneath, ending in "→ null". Scrolls horizontally.
- States: **Active** (gold border/bg, glow, scale pulse) during traversal at 500ms per node · **Newly added** (green for 1.2s) · Normal
- Hovering a node reveals a red 🗑 delete badge (the node shrinks out)
- Starting list: 12, 8, 23, 5, 17
- Legend: Active / Newly added / Normal

**B) Graph (BFS/DFS)**
- Controls: **BFS | DFS** toggle (purple active) · **▶ Run BFS/DFS** (gold gradient) · ↺ reset · a live **"Queue: …"** / **"Stack: …"** pill
- Canvas 380px tall, SVG 660×400. 7 nodes (A–G), 7 edges (A-B, A-C, B-D, B-E, C-F, C-G, D-E). Starts from A.
- Node states: **Current** (gold fill and stroke, pulsing halo ring) · **Visited** (green) · **In queue** (purple) · default. Traversed edges turn gold and thicker with a glow.
- Timing: BFS 700ms per node + 300ms; DFS 600ms per node.
- Legend overlay (top-right, glass): Current / Visited / In Queue
- Below: "VISIT ORDER:" as green circular chips with › separators

**C) Binary Tree**
- Controls: **inorder | preorder | postorder** (cyan active) · **▶ Traverse** · ↺
- Canvas 340px. A fixed BST: 50 → (30 → 20, 40), (70 → 60, 80).
- Highlighted node: gold with a pulsing halo, and its edges turn gold. Visited nodes turn green. 600ms per step.
- Info overlay (top-left): the mode name + "Left → Root → Right" / "Root → Left → Right" / "Left → Right → Root"
- Below: "ORDER:" green chips

**D) Sorting**
- Controls: **Bubble Sort | Selection Sort | Insertion Sort** (gold active) · **▶ Sort** · **⚡ Randomize** (8 random values 10–99) · a "Comparisons: N" counter
- Bars (224px tall area): the value label above each bar, height relative to the max. Colors: **comparing** = gold gradient with a glow and a moving shimmer · **sorted** = green gradient · unsorted = navy gradient (grey-blue in light). Spring animations.
- Starting array: 64, 34, 25, 12, 22, 11, 90, 45. Step delay 250–300ms.
- Legend + a complexity note: Bubble/Selection "O(n²) time · O(1) space", Insertion "O(n²) worst · O(n) best"

### 10.4 Algorithm info cards (4 columns)
- **Linked List:** Insert Head: O(1) · Insert Tail: O(n) · Delete: O(n) · Access: O(n)
- **Graph (BFS):** Time: O(V + E) · Space: O(V) · Uses: Queue · Finds: Shortest path
- **Binary Tree:** Insert: O(log n) · Search: O(log n) · Inorder = sorted · Height: O(log n)
- **Bubble Sort:** Best: O(n) · Avg: O(n²) · Worst: O(n²) · Space: O(1) in-place

---

## 11. Auth pages

All three share the same shell. They **do not follow the theme toggle**: the page is always dark and the form panel is always white.

**Page background:** `radial-gradient(ellipse 140% 65% at 50% -5%, rgba(67,56,202,0.42) …)` over a vertical gradient `#0c0c20 → #060612 → #010106`.

**Card:** max 1040px wide, min 640px tall, radius 22, deep shadow. Split into:
- **Left image panel (52%, hidden below lg)** (`AuthLeftPanel`): full-bleed `login.png` photo with a dark gradient overlay (light at the top, ~87% black at the bottom). Top: a tiny uppercase label with a hairline. Bottom: a large **Playfair Display light** heading (`clamp(2.4rem, 3.8vw, 3.2rem)`) and a quote in 60% white.
- **Right form panel (48%, white):** logo (custom SVG of 3 concentric ellipses + "DSARunway"), the form, and a footer link.

**Form styling:** inputs `#f8f9fb` bg, `#e5e7eb` border, radius 10, indigo focus ring (`#6366f1` + 3px glow). Primary button `#111827` (near-black), radius 2xl, hover `#1f2937`. Error box: red-50 bg, red border, rounded.

### 11.1 Login (`/login`)
- Left panel: label "YOUR DSA JOURNEY", heading "Master / Every / Algorithm", quote "AI-powered tutoring for Data Structures & Algorithms. Visualize, practice, and conquer every topic at your own pace."
- H1 "Welcome Back" (Playfair), sub "Sign in to continue your DSA learning journey"
- Fields: Email ("Enter your email"), Password ("Enter your password", with an eye toggle)
- **Remember me** checkbox · **Forgot Password** link → `/forgot-password`
- **Sign In** button ("Signing in…" while loading) → on success `router.push("/dashboard")`. On error: "Invalid email or password. Please try again."
- **Sign In with Google** button (Google "G" SVG) → `signIn("google")` → `/dashboard`
- Footer: "Don't have an account? **Sign Up**" → `/signup`

### 11.2 Signup (`/signup`)
- Left panel: label "JOIN THE PLATFORM", heading "Start Your / DSA / Journey", quote "Join learners worldwide mastering Data Structures & Algorithms with AI-powered guidance tailored to your pace."
- H1 "Create Account", sub "Sign up to start learning DSA with your AI tutor"
- Fields: **Full Name**, **Email**, **Password** ("At least 8 characters", eye toggle), **Confirm Password** ("Repeat your password", eye toggle)
- Validation: passwords must match ("Passwords do not match."); minimum 8 characters ("Password must be at least 8 characters.")
- Saves the full name to `localStorage.user_display_name`, then auto signs in with credentials and goes to `/dashboard`
- Also has Google sign-up and a "Already have an account? Sign In" link

### 11.3 Forgot password (`/forgot-password`)
- Left panel: label "PASSWORD RESET", heading "Regain / Your / Access", quote "Don't worry — it happens. Enter your email and we'll send a secure link to reset your password."
- **Form state:** H1 "Forgot Password?", sub "Enter your registered email and we'll send you a reset link", email input ("Enter your registered email"), **Send Reset Link** ("Sending…")
- **Success state:** icon, H1 "Check Your Email", "We sent a password reset link to **{email}**. Check your inbox and click the link to reset your password.", "Didn't receive it? **Resend**" (returns to the form)
- Footer: "← Back to Sign In" → `/login`
- (The reset is simulated; nothing is actually sent.)

---

## 12. Page: Profile (`/profile`)

Width 640px. Navbar plus an 88px spacer.
- H1 "Profile Settings", sub "Manage your display name and account info"
- **Avatar card:** a 68px gold gradient circle with black initials, the display name, the email, and a gold "👤 DSARunway Member" tag
- **Edit Info card** (uppercase heading "EDIT INFO"):
  - **Display Name** (IdCard icon, gold), required, gold focus ring. Helper: "This name appears on your dashboard and navbar."
  - **Email** (Mail icon, purple), read-only at 60% opacity with a not-allowed cursor. Helper: "Email is managed by your sign-in provider and cannot be changed here."
  - **Save Changes** (gold gradient, Save icon). On save it turns green with "✓ Saved!" for 2.5s. Writes `localStorage.user_display_name`, which updates the navbar and dashboard greeting.
- Loading state: centered "Loading…"

---

## 13. DSR rewards system

Source: `src/lib/dsr.ts`. Stored in `localStorage["dsr-points-v1"]`. The rules run in the browser for now; the backend will own them later.

**State:** `{ points: number, history: {ts, reason, amount}[] (latest 50), daily: Record<action, "YYYY-MM-DD"> }`

**`awardDaily(action, amount, reason)`** awards each action at most **once per calendar day**.

| Action | Points | Where it is awarded | Status |
|---|---|---|---|
| `visit`, daily visit | **+1** | opening `/dashboard` | ✅ wired |
| `run`, daily coding | **+10** | first successful code run in `/learn` each day | ✅ wired |
| daily lesson ("Watch a lesson") | **+10** | shown in the UI | ❌ not wired yet |

**Reward tiers:**

| At | Icon | Color | Title | Description |
|---|---|---|---|---|
| 100 | medal | `#cd7f32` | Bronze Badge | Profile flair + priority hints |
| 250 | book | `#8b5cf6` | Pattern Playbook | Top-15 DSA patterns cheat sheet |
| 500 | folder | `#f59e0b` | Company-wise DSA Sheet | + SQL interview sheet unlock |
| 1000 | mic | `#06b6d4` | Mock Interview Pass | 1:1 AI mock interview session |

---

## 14. Curriculum and subtopic data

There are **three separate topic lists** in the code (see §21):
1. **Landing** pills: 16 generic topic names (§6.5)
2. **Learn sidebar**: 6 categories / 27 items (§8.4)
3. **Topics page `CURRICULUM`**: 6 categories / 30 topics with difficulty, done/score and 3 sample problems each (§9.3)

**Subtopics** (`src/lib/subtopics.ts`): a curated list per topic, each with `{ id (slug), title, difficulty }`, grouped Easy/Medium/Hard. 13 topics have subtopic lists, **261 subtopics** in total:

| Topic | # subtopics | Sample titles |
|---|---|---|
| Basics | 30 | Introduction to Programming, Data Types, … For Loop, … GCD - Euclidean Algorithm, Prime Check, Time and Space Complexity Basics, Integer Overflow and Precision Errors |
| Pattern Printing | 22 | Pattern 1 - Rectangular Star Pattern … Diamond, Binary Number Triangle, Number Crown … |
| Arrays | 40 | Largest Element, Second Largest, Two Sum, Kadane's Algorithm, Next Permutation, Set Matrix Zeroes, Spiral Matrix, 3 Sum, 4 Sum, Count Inversions … |
| Basic Sorting Algorithms | 3 | Selection, Bubble, Insertion Sort |
| Basic Recursion | 9 | |
| Advanced Recursion | 25 | Pow(x,n), Generate Parentheses, Power Set, Combination Sum I/II, Subsets I/II, … |
| Bit Manipulation | 18 | |
| Binary Search | 32 | |
| Strings | 15 | |
| Linked Lists | 31 | |
| Stacks | 18 | … Trapping Rainwater, Largest Rectangle in a Histogram, Min Stack, Celebrity Problem, Stock Span … |
| Queues | 6 | Implement Queue using Stack, LRU Cache, Sliding Window Maximum, LFU Cache … |
| Sliding Window & Two Pointer | 12 | Longest Substring Without Repeating Characters, Fruit Into Baskets, Minimum Window Substring … |

Topics with no subtopics yet (Trees, Graphs, DP, etc.) fall back to the 3 sample problems on their cards.

---

## 15. Lesson content system

The "RAG grounding" layer. Authored lessons live as **Markdown files in `src/content/<topic>/<id>.md`**. There are **249 lessons, all `status: ready`**, covering every listed subtopic except 1 in Bit Manipulation and 11 in Sliding Window.

| Folder | Files |
|---|---|
| basics | 30 |
| pattern-printing | 22 |
| arrays | 40 |
| basic-sorting-algorithms | 3 |
| basic-recursion | 9 |
| advanced-recursion | 25 |
| bit-manipulation | 17 |
| binary-search | 32 |
| strings | 15 |
| linked-lists | 31 |
| stacks | 18 |
| queues | 6 |
| sliding-window | 1 |

### 15.1 Content model (`SubtopicContent`, `content/types.ts`)
- `id`, `topic`, `title`, `difficulty`, `status` (`draft` | `ready`)
- `summary` (1–2 sentences, used for cards and search)
- `prerequisites[]`, `relatedIds[]` (subtopic ids)
- `theory` (markdown), `intuition`
- `approaches[]`: ordered from naive to optimal. Each has `name`, `idea`, `steps[]` (atomic steps; **each step = one visualization frame**), `code[]` (`{language: cpp|java|python, code, annotations{line→note}}`) and `complexity {time, space, note}`
- `examples[]`: `{input, output, walkthrough[], why}`
- `visualization`: `{kind, description, sampleInput (JSON), highlights[]}`. `kind` is one of: `array, matrix, linked-list, tree, graph, stack, queue, hash-map, recursion-tree, pointer-scan, code-flow, memory-model, custom`
- `edgeCases[]`, `pitfalls[]`
- `commonDoubts[]`: `{question, answer}` (pre-answered student doubts)

**Languages:** C++, Java and Python. The Basics module teaches all three so the student can compare them and pick one at the end of Basics; later lessons use the chosen language and fall back to the first available one.

### 15.2 Markdown format
YAML-like frontmatter + HTML-comment section markers, which stay invisible when the Markdown is rendered:
`<!-- @summary -->`, `@theory`, `@intuition`, `@approach` (`### name`) → `@idea`, `@steps`, `@complexity`, `@code cpp`, `@annotations`; `@example` → `@input`, `@output`, `@why`, `@walkthrough`; `@visualization <kind>` → `@description`, `@sampleInput`, `@highlights`; `@edgeCases`, `@pitfalls`, `@doubt` (`### question`) → `@answer`.

### 15.3 Pipeline
- `content/manifest.ts`: `CONTENT_IDS` (ids only, safe for the client) and `hasContent(id)`. Used by the Topics page for the green "authored" dots.
- `content/registry.ts` (server only): maps id → file, reads it with `fs`, parses it with `md.ts`, caches in production. Also has `getTeachableContent`, `getLanguageGaps("Basics")` and `getContentCoverage()`.
- `content/grounding.ts`: `buildTutorSystemPrompt(content, language?)` produces a deterministic grounded prompt with **GROUNDING_RULES**: teach only the lesson content; reuse its exact variable names, step order and complexity; base answers on COMMON DOUBTS; say plainly when something is out of scope; follow the VISUALIZATION spec; go step by step and assume the prerequisites.
- **API:** `GET /api/content/{id}` returns the content JSON (404 `{error: "No content authored for this subtopic yet."}` if missing). `GET /api/content/{id}?format=prompt[&lang=cpp|java|python]` returns `{id, status, language, systemPrompt}`.
- `scripts/to_md.py`: a one-time converter from the old TypeScript literals to Markdown.

> **For the redesign:** this rich content (theory, approaches with steps, code in 3 languages, worked examples, visualization specs, common doubts, edge cases, pitfalls) **has no UI yet**. A lesson/subtopic page that renders it is the biggest missing screen.

---

## 16. Auth and session (demo mode)

- `lib/fakeAuth.tsx` provides `useSession()`, which **always** returns `authenticated` with user `{ id: "demo-1", name: "DSA Learner", email: "learner@dsarunway.com" }`. `signIn` and `signOut` are no-ops.
- `components/providers/AuthProvider.tsx` wraps the app in `FakeAuthProvider`.
- `proxy.ts` (middleware) is an auth bypass that allows every route (empty matcher).
- The real NextAuth config exists in `lib/auth.ts`: Google + Credentials (the credentials stub accepts any email/password), JWT sessions for 30 days, custom pages `signIn: /login` and `error: /login`. The login and signup pages call the real `next-auth/react` `signIn`.

---

## 17. Client-side persistence

| Key | Contents |
|---|---|
| `dsa-theme` | `"dark"` / `"light"` |
| `user_display_name` | Display name (set on signup and on the profile page) |
| `dsr-points-v1` | DSR state (points, history, daily stamps) |
| `dsr-dash-date` | Dashboard date override (ISO) |
| `dsr-playground-v1` | Compiler workspace `{ files[], openIds[], activeId }` |
| `dsr-term-theme` | Terminal theme id |

Each store sits behind small load/save functions so it can be swapped for the backend API or S3 later.

---

## 18. Static assets (`public/`)

| File | Use |
|---|---|
| `login.png` | 1200×1606 JPEG. Background photo for the auth left panel |
| `typing.mp4` | Looping video behind the landing CTA section |
| `logo.png` | 1024×1024 JPEG. **Not used anywhere currently** |
| `file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg` | Next.js boilerplate, unused |
| `app/favicon.ico` | Favicon |

There is no real logo mark in use. The navbar uses a text wordmark; the footer uses a Brain icon in a gold square; the auth pages use a 3-ellipse SVG. **The redesign should define one consistent logo.**

---

## 19. Unused/leftover components

- `components/animated-logo-rolodex.tsx`: `LogoRolodex` / `DivOrigami`, a 3D flip "rolodex" of company logos (Amazon, Google, Meta, GitHub, Twitch). Not used.
- `components/gradient-dots.tsx`: `GradientDots`, an animated hexagonal rainbow dot background. Not used.
- Radix dialog/progress/tabs, react-markdown and remark-gfm are installed but unused.

---

## 20. What is real vs mocked

| Feature | Status |
|---|---|
| Theme toggle and persistence | ✅ Real |
| Route progress bar and page fade | ✅ Real |
| Compiler: multi-file workspace, editor, highlighter, auto-save | ✅ Real |
| Compiler: running code (Wandbox), stdin, terminal commands, themes, problems/output | ✅ Real |
| Static complexity estimate | ✅ Real (heuristic) |
| DSR points (visit +1, run +10), reward tier progress | ✅ Real (localStorage) |
| Profile display name | ✅ Real (localStorage) |
| Visualizer (all 4) | ✅ Real, interactive, but on fixed sample data (only the linked list and sort array are editable) |
| Topics search/filter/expand, authored-content dots | ✅ Real |
| Lesson content API and grounding prompt | ✅ Real (no UI consumes it yet) |
| AI tutor responses | ❌ Canned, one fixed reply per agent after a 1.8s delay |
| Learn Outline panel | ❌ Static (always Linked Lists) |
| File upload, image, PDF, voice, drag-drop | ❌ UI only |
| Message 👍👎🔊↻, Settings icon, "Last 6 Months ↓" / "By Difficulty ↓" pills | ❌ Decorative |
| Dashboard stats, topic progress, charts, sessions, recommendations, achievements, streak | ❌ Mock data |
| Heatmap | ❌ Deterministic placeholder |
| Topics done/score | ❌ Hard-coded |
| Auth (login/signup/Google/forgot password) | ❌ Demo mode, always logged in |
| Footer social links | ❌ `href="#"` |
| "Watch a lesson +10 DSR" | ❌ Not wired |

---

## 21. Known inconsistencies to fix in the redesign

1. **No shared design tokens.** Every page redefines its own BG/CARD/BORDER/TEXT values inline, with slight differences: page bg is `#020b18`, `#070d1b` or `#080810`; secondary text is `#64748b`, `#6b7280` or `#7d8ba3`. These should become one token set (CSS variables) for dark and light. The shadcn oklch variables in `globals.css` are effectively unused.
2. **Three different topic lists** (landing 16, learn sidebar 27, topics page 30) with different names ("BST" vs "Binary Search Tree", "Searching" vs "Binary Search"). "Binary Search" appears twice on the Topics page. There should be one curriculum source.
3. **Auth pages break the visual language:** an indigo/black-and-white palette, a white panel, Playfair headings, they ignore the theme toggle, and a different logo.
4. **Three different logos** (text wordmark, Brain-in-gold-square, 3-ellipse SVG), plus an unused `logo.png`.
5. **Agent naming mismatch:** marketing says 5 agents (Orchestrator, Teacher, Assessment, Feedback, Learning Path). The Learn UI offers Teacher, Assess, Feedback and **Hint**: no Learning Path, and Orchestrator only appears as the welcome message.
6. **Dashboard numbers contradict each other:** 8/20 topics (40%) vs 54% overall vs Topics page 4/30 done; streak 12 days vs "2 days away from your longest".
7. **Not responsive:** the Dashboard uses fixed 4-column, 2-column, `1fr 380px` and 6-column grids; the Visualizer uses 4 columns; the Learn workspace is desktop only. Only the Navbar and Landing adapt to mobile.
8. **No lesson/subtopic detail page**, even though 249 rich lessons exist (§15).
9. Landing claims "20+ DSA Topics" and "Join thousands of engineers", which are placeholder marketing figures.
10. The `/learn` light theme mixes a VS Code blue status bar with gold accents.

---

## 22. File map

```
client/
├─ package.json, next.config.ts, components.json, postcss.config.mjs, eslint.config.mjs, tsconfig.json
├─ README.md
├─ public/            login.png, typing.mp4, logo.png (unused), boilerplate svgs
├─ scripts/to_md.py   TS → Markdown content converter
└─ src/
   ├─ proxy.ts                         auth bypass middleware
   ├─ app/
   │  ├─ layout.tsx                    root: fonts, providers, RouteProgress, metadata
   │  ├─ template.tsx                  per-route fade-in
   │  ├─ globals.css                   Tailwind v4 theme, utility classes, keyframes, shadcn vars
   │  ├─ page.tsx                      Landing
   │  ├─ dashboard/page.tsx            Dashboard
   │  ├─ learn/page.tsx                AI tutor + compiler workspace (1,764 lines)
   │  ├─ topics/page.tsx               Curriculum browser
   │  ├─ visualizer/page.tsx           4 visualizers
   │  ├─ profile/page.tsx              Profile settings
   │  ├─ login/ signup/ forgot-password/page.tsx
   │  └─ api/
   │     ├─ auth/[...nextauth]/route.ts
   │     └─ content/[id]/route.ts      lesson JSON / grounded prompt
   ├─ components/
   │  ├─ layout/Navbar.tsx             floating pill navbar
   │  ├─ layout/RouteProgress.tsx      top loading bar
   │  ├─ auth/AuthLeftPanel.tsx        auth image panel
   │  ├─ providers/AuthProvider.tsx    fake session provider
   │  ├─ animated-logo-rolodex.tsx     (unused)
   │  └─ gradient-dots.tsx             (unused)
   ├─ context/ThemeContext.tsx         dark/light theme
   ├─ lib/
   │  ├─ dsr.ts                        DSR points engine + reward tiers
   │  ├─ subtopics.ts                  261 subtopics across 13 topics
   │  ├─ fakeAuth.tsx                  demo session
   │  ├─ auth.ts                       real NextAuth config
   │  ├─ useProfileName.ts             display-name hook
   │  └─ utils.ts                      cn()
   └─ content/
      ├─ types.ts                      SubtopicContent model
      ├─ manifest.ts                   authored ids (client-safe)
      ├─ registry.ts                   server loader
      ├─ md.ts                         Markdown parser
      ├─ grounding.ts                  tutor system-prompt builder
      └─ <topic>/<id>.md               249 authored lessons
```
