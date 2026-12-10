# Web Portofolio Alfadiaz Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A bilingual (ID/EN) static portfolio for Muhammad Syahrial Alfadiaz that copies the layout and behaviour of the "Jervin" reference site, with an "A" intro animation (Angga reference) and a big-name + cut-out photo ribbon-reveal hero (Rin reference), featuring his data-analysis projects first.

**Architecture:** Astro static site with React islands for interactive parts and GSAP for animation. All content lives in Astro content collections (one file per item per locale) validated by zod; pure TypeScript helpers in `src/lib/` decide ordering, section visibility and computed numbers, and are unit-tested with Vitest. Each page section is one component that renders nothing when its data is empty.

**Tech Stack:** Astro 5, @astrojs/react, React 19, TypeScript (strict), GSAP 3 (+ ScrollTrigger), Vitest, Playwright (smoke tests), plain CSS with custom properties, Vercel.

**Spec:** `docs/superpowers/specs/2026-12-10-portfolio-design.md` (reference frames in `docs/reference/`, look at them before building any section).

## Global Constraints

- Locales: `id` (default, served at `/`) and `en` (served at `/en/`). Every user-visible string exists in both.
- Default theme dark; light theme via toggle. Theme stored in `localStorage` key `theme`, every access wrapped in try/catch.
- Intro plays at most once per browser session (`sessionStorage` key `intro-seen`), is skippable, total ≤ 4 s, and becomes a ≤ 300 ms fade under `prefers-reduced-motion: reduce`.
- Hero assets live at fixed paths `public/hero/photo.png` and `public/hero/alt.png`; replacing those files must need no code change. Until the user supplies them, both are neutral silhouette placeholders (alt = chrome-tinted).
- No fabricated content: any section whose collection is empty renders nothing and is removed from the nav.
- Deferred projects (GoLaundry, Washpoint, Kelompok-8 DiDiaz) and the private repo `Apologize-letter` are not included.
- About and Expertise copy is a draft written only from facts in `alfadiazzz/alfadiazzz` README and project READMEs; each draft file has `draft: true` and the README lists them for user review.
- Ambient soundscape exists but is off by default.
- Contact form posts to Web3Forms using public env `PUBLIC_WEB3FORMS_KEY`; with no key the form is replaced by a mailto link.
- Heavy effects (code rain, 3D gallery, lanyard physics) load only when visible (`client:visible`) and are simplified below 768 px width.
- Hosting: Vercel, root path, no `base`.
- Never reuse text, photos or assets from the reference sites.

## Review Focus

1. JavaScript disabled or an animation script throws → all content must still be visible (intro overlay and hero must not hide the page by default; hide only after JS adds a class). Test in Task 6.
2. `prefers-reduced-motion: reduce` → no intro sequence, no ribbon loop, no marquee motion, code rain static. Test in Task 6.
3. Narrow phone (360 px) → hero name and nav never overflow horizontally. Test in Task 7.
4. Switching language on a project detail page → lands on the same project in the other language, not on the home page. Test in Task 3.
5. `localStorage`/`sessionStorage` unavailable (private mode, blocked storage) → theme toggle and intro still work for the visit without errors. Test in Task 4.

---

### Task 1: Project scaffold, i18n routing, build smoke test

**Files:**
- Create: `package.json`, `astro.config.mjs`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `vercel.json`, `.env.example`
- Create: `src/layouts/BaseLayout.astro`, `src/pages/index.astro`, `src/pages/en/index.astro`
- Create: `src/styles/tokens.css`, `src/styles/global.css`
- Test: `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `BaseLayout` props `{ locale: 'id' | 'en'; title: string; description: string; alternatePath: string }`; it sets `<html lang>`, `data-theme="dark"`, hreflang links, and loads fonts. CSS custom properties in `tokens.css`: `--bg`, `--fg`, `--muted`, `--line`, `--accent`, `--font-display` (condensed bold sans, e.g. Anton or Bebas Neue), `--font-serif` (italic serif, e.g. Instrument Serif), `--font-mono` (e.g. JetBrains Mono), with `[data-theme="light"]` overrides.
- Astro i18n config: `i18n: { defaultLocale: 'id', locales: ['id','en'], routing: { prefixDefaultLocale: false } }`.

- [ ] **Step 1: Scaffold** Astro + React + TS strict, add `gsap`, `vitest`, `@playwright/test`. Scripts: `dev`, `build`, `preview`, `test` (vitest run), `test:e2e` (playwright against `preview`).
- [ ] **Step 2: Write the failing smoke test** `tests/e2e/smoke.spec.ts`: `/` has `html[lang="id"]` and `/en/` has `html[lang="en"]`; both have `html[data-theme="dark"]`; each page has an `hreflang` link to the other.
- [ ] **Step 3: Run** `npm run build && npm run test:e2e` → FAIL.
- [ ] **Step 4: Implement** BaseLayout, tokens and two placeholder pages.
- [ ] **Step 5: Run** `npm run build && npm run test:e2e` → PASS.
- [ ] **Step 6: Commit** `feat: scaffold astro site with id/en routing`

### Task 2: Content collections and section logic

**Files:**
- Create: `src/content.config.ts`
- Create: `src/lib/content.ts`
- Create: one empty-collection placeholder `.gitkeep` per folder in `src/content/{projects,tech,expertise,experience,certificates,events,testimonials,about}/`
- Test: `tests/unit/content.test.ts`

**Interfaces:**
- Produces (zod schemas in `content.config.ts`, every entry has `locale: 'id'|'en'` and a `slug` shared across locales):
  - `projects`: `{ slug, locale, title, kind: 'data'|'web'|'other', featured: boolean, order: number, summary, question?, findings?: {value: string; label: string}[], stack: string[], role, image: string, links: {repo?: string; live?: string; notebook?: string}, group: boolean }` + markdown body (case study).
  - `tech`: `{ slug, locale, name, category: 'data'|'web'|'tools', note, icon }`
  - `expertise`: `{ slug, locale, order, title, description, stack: string[], projects: string[] (project slugs), draft: boolean }`
  - `experience`: `{ slug, locale, type: 'education'|'work'|'organization', title, place, start: string (YYYY-MM), end?: string, description }`
  - `certificates`: `{ slug, locale, title, issuer, date, category, image, url? }`
  - `events`: `{ slug, locale, title, date, image }`
  - `testimonials`: `{ slug, locale, quote, name, role }`
  - `about`: `{ slug, locale, heading, body, draft: boolean }`
- Produces in `src/lib/content.ts`:
  - `sortProjects<T extends {kind; featured; order}>(items: T[]): T[]` — data before others; within kind, featured first, then `order` ascending.
  - `visibleSections(counts: Record<SectionId, number>): SectionId[]` where `SectionId = 'work'|'stack'|'expertise'|'highlights'|'about'|'experience'|'events'|'certificates'|'testimonials'|'contact'`; returns ids in page order, dropping any with count 0 (`contact` always kept).
  - `byLocale<T extends {data:{locale}}>(entries: T[], locale): T[]`

- [ ] **Step 1: Write failing tests** in `tests/unit/content.test.ts`:
  - `sortProjects` on `[web(order 1), data(order 2), data featured(order 3)]` returns `[data featured, data, web]`.
  - `visibleSections({work:2, stack:5, expertise:3, highlights:3, about:1, experience:0, events:0, certificates:0, testimonials:0, contact:0})` equals `['work','stack','expertise','highlights','about','contact']`.
  - `byLocale` filters to the given locale only.
- [ ] **Step 2: Run** `npm test` → FAIL (module missing).
- [ ] **Step 3: Implement** schemas and helpers.
- [ ] **Step 4: Run** `npm test` → PASS; `npm run build` → PASS with empty collections.
- [ ] **Step 5: Commit** `feat: content collections and section visibility`

### Task 3: UI strings and language switch

**Files:**
- Create: `src/i18n/strings.ts`, `src/lib/i18n.ts`
- Test: `tests/unit/i18n.test.ts`, extend `tests/e2e/smoke.spec.ts`

**Interfaces:**
- Produces: `strings: { id: Record<StringKey,string>; en: Record<StringKey,string> }`; `t(locale, key: StringKey): string`; `switchLocalePath(path: string, to: 'id'|'en'): string` — maps `/` ↔ `/en/`, `/projects/x/` ↔ `/en/projects/x/`, keeps `#hash`.
- Section headings copy (fixed): `work` = "Featured *case studies*" / "Studi kasus *pilihan*"; `stack` = "Tools & *technologies* I build with" / "Tools & *teknologi* yang kupakai"; `about` = "Crafting *systems* with clarity & motion" / "Membangun *sistem* dengan jelas & hidup"; `contact` = "Start a *conversation*" / "Mulai *percakapan*"; marquee "BUILDING THE FUTURE" (both). Asterisks mark the italic part.

- [ ] **Step 1: Failing tests:** every key in `strings.id` exists in `strings.en` and vice versa with non-empty values; `switchLocalePath('/projects/olist/#temuan','en')` → `/en/projects/olist/#temuan`; `switchLocalePath('/en/','id')` → `/`.
- [ ] **Step 2: E2E (Review Focus 4):** on `/en/projects/olist-ecommerce-analytics/` clicking the ID toggle lands on `/projects/olist-ecommerce-analytics/` (project pages arrive in Task 8; mark `test.fixme` until then).
- [ ] **Step 3: Run** → FAIL. **Step 4: Implement.** **Step 5: Run** → PASS.
- [ ] **Step 6: Commit** `feat: bilingual strings and locale path switching`

### Task 4: Real content and assets

**Files:**
- Create: `src/content/projects/{olist-ecommerce-analytics,eda-ipm-kemiskinan-ump,pinjamlab,logikaku,kantor-ai,aplikasi-kasir,perpustakaan}.{id,en}.md`
- Create: `src/content/tech/*.{id,en}.json`, `src/content/expertise/*.{id,en}.json`, `src/content/about/main.{id,en}.json`
- Create: `public/projects/*` (images copied from the repos: Olist `docs/dashboard.png`; EDA `images/ipm_vs_miskin.png`, `images/peta_rasio_ump.png`; others: screenshot or generated title card), `public/hero/photo.png`, `public/hero/alt.png` (silhouette placeholders)
- Test: `tests/unit/content-data.test.ts`

**Interfaces:**
- Consumes: Task 2 schemas.
- Source facts: READMEs under `github.com/alfadiazzz/*` (Olist: 96.2K orders, R$13.2M, repeat 3.0%, late 6.8%, rating 4.29 → ~1.7; live https://olist-ecommerce-analytics-dw9lqbcdzqsap7tthyiftx.streamlit.app/. EDA: r = −0,68, r = −0,07, UMP riil +40%, rasio puncak 5,2× 2020; live https://eda-ipm-kemiskinan-ump-w2n7afd2pueuwe3ewowz7f.streamlit.app/. LogikaKu live https://alfadiazzz.github.io/LogikaKu/). Olist is `featured: true`, both data projects `kind: 'data'`; perpustakaan `group: true`.
- Expertise drafts (all `draft: true`): Data cleaning & EDA; SQL analytics; Data visualization & dashboards; Machine learning (in progress); Web development (Laravel & React).

- [ ] **Step 1: Failing tests:** every project/expertise/about slug exists in both locales; exactly one project has `featured: true` and it is `olist-ecommerce-analytics`; every `expertise.projects` slug exists in projects; every `image` path exists under `public/`; no project slug in the deferred list.
- [ ] **Step 2: Run** → FAIL. **Step 3: Write content and copy assets.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `content: projects, stack, expertise and about drafts`

### Task 5: Shell — nav, theme, code rain, bottom bar

**Files:**
- Create: `src/components/shell/PillNav.tsx`, `ThemeToggle.tsx`, `LangToggle.astro`, `CodeRain.tsx`, `BottomBar.tsx`, `src/lib/storage.ts`
- Modify: `src/layouts/BaseLayout.astro`
- Test: `tests/unit/storage.test.ts`, `tests/e2e/shell.spec.ts`

**Interfaces:**
- Produces: `safeGet(store: 'local'|'session', key): string|null` and `safeSet(store, key, value): void` (never throw; fall back to an in-memory map). `PillNav` props `{ sections: SectionId[]; locale }` — renders A logo, one item per visible section, lang toggle, theme toggle, "Say hi" button; active item follows scroll via IntersectionObserver. `CodeRain` renders a full-page fixed canvas at low opacity (~0.12), pauses when tab hidden, static frame under reduced motion. `BottomBar`: left "Keyboard nav" hint (keys `1–9` jump to sections, `T` theme, `L` language), right sound toggle (default off, plays a looped quiet ambient file from `public/audio/ambient.mp3` generated or royalty-free).

- [ ] **Step 1: Failing unit tests (Review Focus 5):** with `localStorage.getItem` throwing, `safeGet('local','theme')` returns null and `safeSet` then `safeGet` returns the set value.
- [ ] **Step 2: Failing e2e:** clicking theme toggle sets `data-theme="light"` and it survives reload; nav item count equals visible sections; pressing `T` toggles theme.
- [ ] **Step 3: Run** → FAIL. **Step 4: Implement.** **Step 5: Run** → PASS.
- [ ] **Step 6: Commit** `feat: pill nav, theme, code rain and keyboard bar`

### Task 6: Intro "A" animation

**Files:**
- Create: `src/components/intro/IntroA.tsx`, `src/components/intro/a-shards.ts`
- Modify: `src/layouts/BaseLayout.astro` (inline script adds `html.js` and, if not seen this session, `html.intro-pending`)
- Test: `tests/e2e/intro.spec.ts`

**Interfaces:**
- Produces: `IntroA` props `{ onDone(): void }`. `a-shards.ts` exports `A_SHARDS: string[]` — SVG polygon point lists for the stencil A (two legs + crossbar wedge, with diagonal gap like `docs/reference/intro_start.png`).
- Sequence (GSAP timeline): white screen → shards slide/scale in from flat parallelograms to form the A (≈1.2 s) → hold 0.4 s → A scales up past the viewport while fill turns grey (≈1 s), the hero photo visible through the A's counter (SVG mask) → overlay removed, `sessionStorage intro-seen=1`. "Lewati/Skip" button top-right. Overlay is only shown when `html.intro-pending` is set, so no-JS visitors never see it.

- [ ] **Step 1: Failing e2e (Review Focus 1 & 2):** with JS disabled, `/` shows the hero name text visible; with reduced motion emulated, intro overlay is gone within 500 ms; normal run: overlay visible at 200 ms, gone by 4500 ms; second navigation in same context shows no overlay; Skip button removes overlay immediately.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: A intro animation`

### Task 7: Hero with ribbon reveal

**Files:**
- Create: `src/components/hero/Hero.astro`, `src/components/hero/RibbonReveal.tsx`
- Test: `tests/e2e/hero.spec.ts`

**Interfaces:**
- Produces: `Hero` props `{ locale }`. Layout per `docs/reference/photo_hero.png`: left, `--font-display` uppercase two lines `SYAHRIAL` / `ALFADIAZ` sized with `clamp()`, full name small beneath, three bullet lines (from strings: role · city, study programme, core stack), CTA "See work" scrolling to `#work`. Right: `RibbonReveal`.
- `RibbonReveal` props `{ photo: string; alt: string }`: stacks `photo` over `alt`; reveals `alt` through an SVG mask whose stroke is a thick textured ribbon path animated with GSAP (stroke-dashoffset + path morph) so it wraps across face/torso; loop every ~6 s and on hover; occasionally reveals `alt` full-frame for ~0.6 s then returns. Static photo under reduced motion. Light theme = dark text on light bg; dark theme = inverted.

- [ ] **Step 1: Failing e2e (Review Focus 3):** at 360×740 viewport `document.documentElement.scrollWidth <= 360` on `/` and `/en/`; hero `h1` contains "ALFADIAZ"; both images load (`naturalWidth > 0`).
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: hero with ribbon reveal`

### Task 8: Featured case studies and project pages

**Files:**
- Create: `src/components/work/WorkSection.astro`, `WorkFilter.tsx`, `ProjectCard.astro`
- Create: `src/pages/projects/[slug].astro`, `src/pages/en/projects/[slug].astro`, `src/components/work/CaseStudy.astro`
- Test: `tests/e2e/work.spec.ts`

**Interfaces:**
- Consumes: `sortProjects`, `byLocale`, `t`.
- Produces: filter pills `all | data | web | other`; first card (featured) large like the reference, findings rendered as big numbers; group projects show a "Proyek kelompok / Group project" badge. Case study page: question → data → method → findings → links, body from markdown.

- [ ] **Step 1: Failing e2e:** first card on `/` is Olist; clicking `web` pill hides both data cards; `/projects/olist-ecommerce-analytics/` shows "3,0%" and a live dashboard link; un-fixme the Task 3 language-switch test.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: case studies section and project pages`

### Task 9: Tech stack, Expertise, Highlights

**Files:**
- Create: `src/components/sections/TechStack.tsx`, `Expertise.tsx`, `Highlights.astro`, `src/lib/highlights.ts`
- Test: `tests/unit/highlights.test.ts`

**Interfaces:**
- Produces: `computeHighlights(input: { projects: {kind; links}[]; certificates: number; intakeYear: number; now: Date }): {key: 'year'|'projects'|'dataProjects'|'dashboards'|'certificates'; value: number}[]` — year of study = `now.year - intakeYear + (now.month >= 8 ? 1 : 0)`; dashboards = projects with `links.live` and kind `data`; omits `certificates` when 0. `intakeYear` = 2025 (from NIM prefix 25).

- [ ] **Step 1: Failing test:** with 7 projects (2 data both with live links), 0 certificates, intake 2025, now 2026-12-10 → `[{year,2},{projects,7},{dataProjects,2},{dashboards,2}]`; with now 2026-03-01 → year 1.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement** helper and the three sections (tech filter pills by category; expertise numbered accordion `01…` showing stack and linked project thumbnails; highlights count-up on view).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: tech stack, expertise and highlights`

### Task 10: About with lanyard ID card

**Files:**
- Create: `src/components/about/About.astro`, `src/components/about/Lanyard.tsx`

**Interfaces:**
- Produces: `Lanyard` props `{ photo: string; name: string; role: string }` — card hanging from a strap, draggable with spring physics (verlet rope or GSAP Inertia-free spring), flips on click (front photo + name, back A logo). Below 768 px: static tilted card, no physics.

- [ ] **Step 1: Failing e2e:** `#about` exists and its heading contains italic `em`; clicking the card toggles `data-side` between `front` and `back`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: about section with lanyard card`

### Task 11: Experience, Events, Certificates, Testimonials (data-gated)

**Files:**
- Create: `src/components/sections/Experience.tsx` (tabs per `type`, vertical timeline), `Events.tsx` (cards floating in CSS 3D space with perspective + slow drift, mouse parallax), `Certificates.tsx` (grid + category filter), `Testimonials.astro`
- Create: `tests/fixtures/` sample entries used only by tests
- Test: `tests/e2e/gated.spec.ts`

**Interfaces:**
- Consumes: `visibleSections`. Each component receives its locale-filtered entries and returns `null` when the list is empty.

- [ ] **Step 1: Failing e2e:** on the real build, `#experience`, `#events`, `#certificates`, `#testimonials` are absent and not in the nav; build with `CONTENT_FIXTURES=1` renders all four. Mechanism: in `src/content.config.ts` each collection's glob loader `base` is `tests/fixtures/content/<name>` when `process.env.CONTENT_FIXTURES === '1'`, else `src/content/<name>`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: data-gated experience, events, certificates, testimonials`

### Task 12: Marquee, contact, footer

**Files:**
- Create: `src/components/sections/Marquee.astro`, `Contact.tsx`, `Footer.astro`

**Interfaces:**
- Produces: marquee of serif-italic "BUILDING THE FUTURE ·" (paused under reduced motion); contact form (name, email, message) POST to `https://api.web3forms.com/submit` with `access_key = import.meta.env.PUBLIC_WEB3FORMS_KEY`, inline validation errors, success/failure message; without key render mailto button. Closing CTA "Let's build your next *data story* together", email, GitHub `https://github.com/alfadiazzz`, LinkedIn/Instagram only if set in `src/config.ts` (`social: {email?; linkedin?; instagram?}`).

- [ ] **Step 1: Failing e2e:** submitting empty form shows an error and makes no request; with key set and request stubbed 200, success text appears; without key, a `mailto:` link exists.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat: marquee, contact form and footer`

### Task 13: Polish, performance, README, deploy

**Files:**
- Modify: components as needed
- Create: `README.md` (ID, aimed at students: what it is, stack, folder map, "cara menambah proyek" in 3 steps, how to replace `public/hero/*.png`, list of `draft: true` files to review, deploy to Vercel), `vercel.json`

- [ ] **Step 1: Run** `npm run build && npm test && npm run test:e2e` → all PASS.
- [ ] **Step 2: Check** Lighthouse (mobile) on `preview`: Performance ≥ 85, Accessibility ≥ 95; fix regressions (lazy-load islands, `astro:assets` image sizes, font `display=swap`).
- [ ] **Step 3: Visual check** at 1440, 768, 360 px in dark and light against `docs/reference/` frames; capture screenshots to `docs/screenshots/`.
- [ ] **Step 4: Commit** `docs: readme and polish`
