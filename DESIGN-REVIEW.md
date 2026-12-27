# Sakina — Redesign Review (for Android)

**Verdict up front:** Sakina does not need a new identity. It needs its existing identity
finished. The deep-green + gold + Amiri sacred-text direction is distinctive, brief-true,
and already half-built as a three-theme token system (light / dark / AMOLED). What reads as
"generic app" today is the chrome around that core: template eyebrows on everything,
proliferating radii, hardcoded hero greens that ignore the themes, glass blur used as
decoration, and screens whose settings/top toolbars compete with the content they serve.
The redesign is therefore **refinement of the visual world, replacement of the component
chrome** — in impeccable's terms: refine the identity, replace the scaffolding. Nothing
below requires discarding the palette, the scene concept, or the Arabic-first reading
experience; several screens (Quran list, calendar, tasbeeh dial, player empty state,
search suggestions) are already close to right and should be left alone.

**Android framing.** The same UI ships as an Android app, so every recommendation is
checked against Material 3 phone conventions: 48dp targets, edge-to-edge insets, system
back (predictive), bottom navigation, background audio, exact prayer alarms, durable
on-device storage, and RTL mirroring. Where the web implementation and Android diverge,
the note says which side should win. The token system in `src/index.css` ports cleanly to
M3 color roles (mapping in §5) — that portability is Sakina's biggest asset and the reason
a `DESIGN.md` capture (Phase 0) matters more than any single screen fix.

**How to read this document.** Each section is tagged with the skill whose lens produced
it, per your instruction to use all of them:

| Skill | Lens applied here |
|---|---|
| `impeccable` | Modes (Read/Operate), critique rubric scores, refine-vs-redesign verdict, DESIGN.md |
| `frontend-design` | Identity critique, generic-tell audit, two-pass plan (propose → self-critique) |
| `ui-ux-pro-max` | Priority order 1–10 (a11y → touch → perf → style → layout → type/color → motion → forms → navigation), database searches |
| `frontend-ui-engineering` | Component architecture, state completeness (loading/empty/error/permission), AI-aesthetic checklist |
| `better-ui` | Exact polish values: concentric radii, shadow-vs-border, icon stroke table, hover guards |
| `improve-animations` (audit way) | Motion audit across its 8 categories + missed opportunities |
| `interaction-design` | Timing/easing tables mapped per surface, feedback & gesture patterns |
| `improve` | Advisor framing: initiatives ordered by leverage, direction options kept separate |
| `code-review` | Standards axis: `AGENTS.md` constraints that bound the redesign; spec axis: "Android app" as the spec |

---

## 1. Diagnosis — what's actually wrong (impeccable + frontend-design)

### Modes

Sakina is two products sharing one chrome:

- **Read mode** — Quran reader, hadith reader, calendar. The visitor understands something.
  Chrome must recede; the sacred text is the interface.
- **Operate mode** — prayer times, tasbeeh, player, settings, offline library, search.
  The visitor completes a task; scanability and feedback lead.

Most current defects come from dressing Read surfaces in Operate chrome (five icon buttons
and a reciter picker interrupting the title→basmala flow; tafsir printed under every ayah
by default so commentary competes with the text) and Operate surfaces in decoration
(500ms sheet entrances, a permanently animated nature scene behind glass cards on the two
most-scrolled surfaces). The redesign rule that follows: **Read screens go quiet;
Operate screens go precise.** Boldness is spent in exactly one place per screen —
`frontend-design`'s restraint principle, and the current hero already violates it by
spending boldness on empty space (see §7, Home).

### Critique scores (impeccable rubric, Nielsen 0–4)

| Heuristic | Score | One-line evidence |
|---|---|---|
| Visibility of system status | 2 | Skeletons on some routes, bare spinners on others; silent failures in player/downloads |
| Match system↔real world | 2 | Arabic-first voice is right, but English mode turns mixed-language mid-screen; jargon view modes (`بطاقات / المتن وحده / مسترسل`) |
| User control & freedom | 1 | No undo anywhere: MiniPlayer ✕ wipes the queue, deletes are instant, cache-clear is one tap |
| Consistency & standards | 2 | Eyebrow labels, radii (24/26/28/30px), sheet systems, and loading styles each done 2–3 ways |
| Error prevention | 1 | Dead buttons presented as live (Google sign-in, VerseCard Save); destructive actions unguarded |
| Recognition over recall | 2 | Icon-only reader/hadith controls; unlabeled calendar encoding; settings duplicated in two homes |
| Flexibility & efficiency | 2 | Search deep-links and continue-reading are good; 114-item native `<select>` for surah picking is not |
| Aesthetic & minimalist design | 2 | Strong core, noisy periphery (scene + glass + eyebrows + gradients all competing) |
| Error recovery | 1 | Errors are plain text with no retry (search), or swallowed silently (downloads, playback) |
| Help & documentation | 1 | No contextual help; consequential settings (prayer method, custom times) don't explain consequences |
| **Total** | **16 / 40** | A "usable, unfinished" product — exactly what a chrome-level redesign fixes |

**Cognitive load:** failures concentrate in *single focus* (reader), *visual hierarchy*
(home: everything glass, nothing primary), *recognition* (icon-only controls),
*working memory* (same settings in two places, with subtly different effects), and
*progressive disclosure* (tafsir on by default; prayer settings shown before times exist).

**Personas that fail today** (impeccable rubric): *Casey* (distracted one-handed phone
user — the primary Android persona): primary actions sit at the top of the reader; state
is lost or mis-saved across interruptions (tasbeeh count bleed, progress refs); picking a
surah means typing/scrolling a 114-item native select. *Sam* (screen reader / motor):
no `aria-pressed` anywhere, pointer-only seek bar, ~16px dialog close buttons, muted
light-mode contrast at 4.39:1, gold text at 2.33:1. *Jordan* (first-timer): unlabeled
icons, jargon, a Google button that errors, onboarding that interrogates before it gives.

### Generic-tell audit (frontend-design)

Checked against the skill's five AI-default clusters:

1. Warm cream + serif + terracotta — **present in light mode** (`#FAF8F5` paper,
   gold `#C3A055`). But here it is a *choice grounded in the subject* (mushaf paper,
   mosque brass), not a default: it coexists with deep green `#114034` and is modulated
   by two dark themes. Keep — but stop letting it be the onlyregister the chrome speaks.
2. Near-black + acid accent — dark/AMOLED themes sit here (`#0E1514` bg, emerald
   `#51B892`). Legitimate for night reading; the acid note is emerald, subject-true.
3. Broadsheet hairlines — not present.
4. **SaaS-card kit — present and the main offender:** identical rounded glass cards
   (`glass-scene`) for Continue / QuickActions / Virtue / Zikr at equal weight; one soft
   shadow language everywhere; gradient washes on player/prayer heroes.
5. **Template chrome — present:** tracked uppercase eyebrow above nearly every heading
   (the skill's #1 tell), middle-dot meta strings, `→`-free but equivalent "label then
   fragment" patterns, monospace nowhere (good).

Diagnosis in the skill's terms: Sakina's *subject-grounded* choices (palette, Amiri,
scene) are strong; its *ungrounded defaults* (eyebrows, card kit, glass) are what make
screenshots read as templated. The redesign keeps the first list and deletes the second.

### Two-pass plan, self-critiqued (frontend-design process)

**Pass 1 proposal.**

- **Color (named, from current tokens):** Deep Green `#114034` (primary, light),
  Ink Green `#142420` (foreground), Paper `#FAF8F5` (light background), Night `#0E1514`
  (dark background), Brass `#C3A055` (gold accent), Emerald `#51B892` (dark primary).
  Six values, already in `index.css` as HSL tokens — the redesign changes their
  *discipline*, not their values.
- **Type:** Amiri Quran / Amiri (sacred + display Arabic) stays the voice of the content.
  Latin display gets a real voice instead of light-weight Inter at larger sizes
  (proposal: a serif display face for Latin headings — pairing search in §3 returned
  scholarly serif options; final pick is a Phase-0 decision, criteria: old-style figures
  for prayer times, must pair with Inter/IBM Plex Sans Arabic body, must subset small).
  IBM Plex Sans Arabic is body for Arabic UI; Inter is body for Latin UI — this split
  already exists and is correct.
- **Layout:** Phone-first single column, max reading measure ~65ch for translation text,
  Quranic text centered (already), chrome as top app bar (translucent, tonal — §4) +
  bottom navigation. Structural devices (eyebrows, dividers, numbers) only where they
  encode information: section eyebrows deleted except where a section genuinely needs a
  name the content doesn't carry.
- **Principles:** (1) The text is the interface. (2) Calm through restraint — one
  memorable element per screen. (3) Arabic-first typography; Latin follows. (4) Chrome
  recedes on Read, clarifies on Operate.

**Pass 2 self-critique.** Two parts of Pass 1 read as generic defaults and were revised:

- *"Serif display for Latin headings"* risks drifting into tell #1 (cream + serif display)
  if paired with paper backgrounds everywhere. Revision: the serif voice is reserved for
  *display moments* (page titles, verse headings); UI labels and data stay sans. If the
  serif cannot be kept distinct during implementation, drop it — a single well-set sans
  scale beats a decorative second family (the skill says one family is fine).
- *"Translucent top bar"* risks the glass-default tell and the Android GPU cost measured
  in round 2 (stacked `backdrop-blur` over an animated scene). Revision: bars go **tonal**
  (solid surface tint derived from background, M3-style), blur survives only on the home
  hero cards where the scene is the point — and only if the scene is made visible (§7).

Everything else in Pass 1 survived because it is already true in the code's best screens
(reader typography, calendar list, tasbeeh dial) — the redesign generalizes what Sakina
already does well instead of importing a new look.

---

## 2. Design-system findings (ui-ux-pro-max priority order applied)

### P1 Accessibility — fails today, blocks Android store quality gates

Evidence from round 1/2 (all verified in code): zero `aria-pressed` (selected state is
color-only; onboarding theme step shows no selection at all); player seek is a
pointer-only `<div>` with no slider role/keyboard path; search fields are
placeholder-named with `outline-none` and no focus-within ring; settings sliders unnamed
with no defined thumb styling; zero live regions (tasbeeh count never announced);
light-mode `muted-foreground` on `muted` = 4.39:1 and gold text on paper = 2.33:1
(dark/AMOLED pass). On Android these map 1:1 to TalkBack semantics — `aria-pressed` →
toggleable state description, slider role → `Slider` semantics with value announcements,
live regions → `liveRegion` polite. **Redesign rule: state is never color alone; every
control ships name + role + value + ≥48dp target as one component contract**
(`frontend-ui-engineering`'s component standards, §6).

### P2 Touch & interaction — phone-first or not at all

Main chrome is good (`h-11`/`min-h-[48px]`, safe-area aware). The failures are in shared
primitives and chips: `ui/button.jsx` defaults to 36px/32px, dialog/sheet close buttons
are ~16px (below even WCAG 2.5.8's 24px AA floor), chip rows run ~28–33px tall, the
Quran toolbar's five 36px buttons have no hit-area expansion. Android/M3 guidance is
48dp minimum with 8dp+ separation. `ui-ux-pro-max`'s jetpack-compose stack search
returned navigation guidance (below) and its `web` domain confirmed the safe-area rule
already partially implemented in `AppShell.jsx:123,170` — keep and extend it to the
reader/player immersive routes, which currently rely on the shell for insets they bypass
(`AppShell.jsx:30` returns children bare).

### P3 Performance-as-design — the scene costs more than it shows

Evidence: five full-screen scene layers mounted at once with 60s drift + 90s blurred mist
+ 54 particles (`NatureBackdrop.jsx`, `index.css:259-319`), under 20–22px
`backdrop-blur` on 6+ home cards, sticky header, and bottom nav simultaneously. In the
rendered screenshots the scene is *nearly invisible* — near-black with faint stars. The
redesign either (a) makes the scene actually visible in the hero region only, paused
off-screen, single active layer; or (b) cuts it to a static gradient + stars. What it
cannot do is keep paying full compositor cost for an invisible effect on low-end Android
GPUs. Same principle for fonts: 11 faces across 4 families render-block every route
(`__root.jsx:27-31`); self-host subsetted woff2 (also removes a network dependency the
Android build should not have — bundle fonts as assets).

### P4 Style selection — database check, honestly reported

`ui-ux-pro-max` searches run for this review: `--design-system "quran prayer muslim
companion reading"` (dials variance 3 / motion 3 / density 4), `--domain style
"minimal calming reading" --rtl=full`, `--domain ux "bottom navigation back behavior"`,
`--stack jetpack-compose "navigation bar"` / `"touch targets safe areas"` (0 results on
first query; retry returned navigation results).

- The design-system generator returned a **landing-page pattern (hero + testimonials +
  CTA)** and a Latin scholarly-serif pairing with a brown/amber palette. Verified against
  the product and **rejected**: Sakina is a Read/Operate app with a pinned green/gold/
  Amiri identity; importing that output would violate `impeccable`'s "the brief wins."
  Per the skill's own contract, unverified/off-topic output is not persisted or applied.
- What *was* corroborated: **Minimalism & Swiss Style** as the style family
  (`rtl_level: full`, low accessibility risk, requires contrast-text-4.5 + visible focus
  + reduced-motion — precisely the P1 list), `subtle` motion tier, standard density.
  That triangulates the Pass-1 plan: minimal, grid-true, restrained.
- UX domain: back-button predictability is High severity ("preserve navigation history;
  don't break browser/app back") — on Android this becomes *predictive back* (§4).
- Jetpack Compose stack: typed routes (`sealed class Route`, not strings) and
  event-based navigation (VM `Channel`, not replayed `StateFlow`) — relevant only if
  the Android app goes native (§8); recorded here so the decision is informed.

### P5 Layout & responsive — the phone is the design, desktop is the adaptation

Current shell: 88px side rail ≥1024px (`AppShell.jsx:70`), sticky top bar + bottom nav
below. For Android the phone layout is *the* layout; tablet/foldable is the adaptation
(rail at ≥600dp width is already the right instinct). Two concrete problems:
`min-h-[calc(100svh-7rem)]` hero (`HomeHero.jsx:13`) pushes primary content below the
fold on exactly the small screens Android lives on; and several screens center content
in a narrow column on desktop leaving voids (onboarding step 1 on a wide screen is
55% empty gradient — acceptable on phone, broken-feeling on tablet; needs a max-width
content column with the scene as full-bleed background, which onboarding partially has).

### P6 Typography & color — tokens exist, discipline doesn't

- **Type:** `--font-heading/--font-body/--font-display` all resolve to Inter
  (`index.css:31-33`), so hierarchy is carried by size + `font-light` + tracking —
  hence the eyebrow shouting. Arabic headings also get `tracking-tight` in places,
  fighting script joins when the `html[lang=ar]` tracking reset doesn't apply
  (`index.css:191-193`, `hadith.$collection.index.jsx:34`). Fix is a real scale (§5)
  plus the rule: *tracking is a Latin-only device; Arabic gets weight/size/leading.*
- **Color:** semantic tokens are complete for 3 themes, then bypassed: prayer hero and
  player card hardcode saturated greens (identical in AMOLED, defeating it),
  onboarding hardcodes a gradient, radii/hex proliferate per-screen. `ui-ux-pro-max`
  P6 anti-pattern "raw hex in components" — every hex found in components is a token
  that wasn't finished.

### P7 Animation — see §6 (full audit-way table).

### P8 Forms & feedback — auth cluster is the worst offender

English-only auth pages inside an Arabic-default app; "Continue with Google" as the
topmost control throwing "not available"; forgot-password promising an email that never
arrives. Redesign direction: auth becomes a short, honest, localized flow
(email/password, consequences stated), or — if local-only accounts remain — the copy
says "on this device" everywhere, including Settings' current cross-device sync promise
(`settings.jsx:437-440` vs `account.js:1`). Form rules from the priority table (visible
labels — already good in `components/auth/*`; errors near fields — good; progressive
disclosure — violated by prayer settings) become the acceptance checklist.

### P9 Navigation patterns — predictable back is the Android contract

`ui-ux-pro-max` High: "Users expect back to work predictably." Today every route change
is the same 260ms fade (`_site.jsx:13`) regardless of direction — acceptable on web,
wrong on Android where system back must feel like *returning*. The redesign specifies
directional transitions (forward: content slides/parallaxes in from the reading-start
edge; back: reverse; tab switches: crossfade, no slide) so the web build and a native
shell with predictive back tell the same story. Bottom nav ≤5 (§4 IA). Deep links
already mostly work (search → hadith highlight is exemplary); the search tab must move
into the URL so back/refresh/share preserve it.

### P10 Charts & data — one surface

PrayerArc is a static SVG (fine). Calendar encodes two date systems in one cell with no
legend — a data-labeling failure, fixed by labeling ("Hijri / Gregorian" micro-labels
or a legend row) rather than redesign.

---

## 3. Polish system — exact values (better-ui)

Polish never outranks a broken interaction (skill's own rule), so this section is the
finishing spec once §§4–7 land. Values are exact, per the skill.

**Shape (concentric rule).** Where a padded parent contains a child surface, outer radius
= inner radius + padding (+ border). Today's proliferation — `--radius: 1.25rem` token
existence beside `rounded-[24px]` (`.card-soft`), `[26px]`, `[28px]`, `[30px]` one-offs —
becomes a three-step scale derived from the token: **small 12px** (chips, small cards),
**medium 20px** (cards, sheets top corners 28px per existing BottomSheet), **large 28px**
(hero surfaces). Nested pairs must obey inner+padding=outer; past 24px padding treat as
separate surfaces. This also maps 1:1 to M3 shape tokens (extraSmall→full) in §5.

**Elevation.** Borders for structure (dividers, inputs ≥3:1 boundary contrast, selected
states), layered transparent shadows for depth. `.card-soft`'s current single soft shadow
is fine as the elevation-1 recipe; keep `border: 1px solid transparent` beside any
shadow ring so forced-colors/Windows high-contrast still draws an edge (skill recipe).

**Hover/press on touch.** Tailwind 3 `hover:` compiles unguarded — on Android WebView,
`:hover` latches after tap and reads as stuck selection (visible today on QuickActions,
ContinueCard, AyahBlock). Rule: all hover styling behind `@media (hover:hover)`; pressed
state carries the feedback on touch (§6). `-webkit-tap-highlight-color: transparent` is
already set (`index.css:135`) — keep, since ripple/press states now own that flash.

**Icons.** One library (Lucide — already), `currentColor` everywhere (verify no
hardcoded `fill=` hexes), outline default, fill = active. Stroke matched to adjacent
text weight per the skill table (1.5px @400 → 2.5px @700): today the same 11–12px labels
sit beside strokes of 1.4 / 1.6 / 1.8 / state-based 1.6–2.0 (`QuickActions.jsx:32`,
`AppShell.jsx:99-100`, `HomeHero.jsx:110`). Standardize: nav/UI icons 1.6 at 400-weight
labels, 2.0 when active — and encode it as the *system* (the active-state weight change
in `AppShell.jsx:194` is actually the right idea, applied to one component only).
RTL: mirror only direction-meaning icons (back chevrons, arrows); play/media and
compass never mirror (skill's `icons.md` rule — audit `BackButton` chevron under RTL).

**Overlays.** Every scrollable sheet/dialog gets `overscroll-behavior: contain`
(BottomSheet/SelectSheet already do; Radix sheet/dialog wrappers must be checked).
Images (scene art, if kept): 1px inset outline `oklch(0 0 0 / 0.1)` light /
`oklch(1 0 0 / 0.1)` dark — never a tinted palette color (colored fringe).

**Optical alignment.** Play triangle nudged toward its point (MiniPlayer/player
transport), icon-side padding −2px on icon+label buttons, tasbeeh reset/clock icons
centered in their pills. Judge by eye at 100% and 200% zoom; these are the sanctioned
exceptions to exact values.

---

## 4. Information architecture for Android (improve + ui-ux-pro-max P9)

Current phone nav: Home / Quran / Hadith / Prayer / **Settings** (`AppShell.jsx:9-15`) —
five slots, one spent on Settings, while five devotional/utilitarian destinations
(Tasbeeh, Player, Calendar, Qibla, Offline) are reachable only by hunting through
respective screens. On Android, Settings-as-tab also fights the platform expectation
that settings live behind a profile/overflow affordance.

**Proposed phone IA** (bottom bar, M3 NavigationBar, ≤5):

| Slot | Destination | Rationale |
|---|---|---|
| 1 | Home | Continue + verse-of-day + next prayer glance |
| 2 | Quran | List → reader (immersive, no bar) |
| 3 | Hadith | Library → collection → section |
| 4 ◆ | Prayer | Times + qibla + calendar as segments inside |
| 5 | More | Tasbeeh, Player/library, Offline, Saved, Settings, account |

Player becomes a full-screen modal destination (already immersive at `/player`,
`AppShell.jsx:30`) opened from MiniPlayer, with system back returning to the invoking
tab — the tab-memory logic already in `AppShell.jsx:40-44` (last-path-per-tab,
second-tap-to-root) is exactly the Android Navigation component behavior; keep it and
specify it as a requirement for the native shell.

**System contracts the redesign must honor on Android:**

- **Edge-to-edge everywhere:** status/nav bar insets consumed per-screen, including the
  immersive reader/player routes that bypass `AppShell` today. Web side: keep
  `env(safe-area-inset-*)` (present in shell/header/nav) and extend to reader toolbars.
- **Theming the system bars:** `theme-color` is hardcoded `#0d3b2c` (`__root.jsx:22`) —
  wrong on light theme (dark green bar over paper). In the Android shell this becomes
  status-bar color from the active theme token (scrim or surface-dim), per theme.
- **Predictive back:** directional transitions (§2 P9); sheet dismiss from edge-swipe
  must not collide with system back gestures — consolidate to **one** sheet system with
  real drag-to-dismiss `overscroll-contain` (§6), matching M3 modal bottom sheet
  behavior (drag handle that works, scrim tap, back press all dismiss).
- **Gesture conflicts:** pull-to-refresh vs bottom-nav hide-on-scroll vs reader header
  hide — one scroll-chrome policy: bars hide on scroll-down past threshold, show on
  scroll-up; refresh only at top with the indicator tracking the finger 1:1 (today's
  200ms transition during drag trails the finger — round 2).
- **48dp everywhere** (§2 P2) including the ~16px dialog closes and 36px reader
  controls, achieved via hit-area expansion (`after:-inset-*` pattern already used in
  places) or larger visual targets.

---

## 5. Token redesign — the bridge to Android (impeccable `document` + frontend-ui-engineering)

Phase 0 deliverable: a checked-in `DESIGN.md` generated from the code (impeccable's
`document` command), so tokens have one written source of truth that both the web build
and any Android implementation consume. The redesign changes the *system*, minimally:

**Color → M3 role mapping** (values stay; roles get named):

| Sakina token today | M3 role | Light | Dark / AMOLED |
|---|---|---|---|
| `--primary` | primary | `#114034` | emerald `#51B892` / `#…54%` |
| `--primary-foreground` | onPrimary | paper | night ink |
| `--background / --card` | background / surface | `#FAF8F5` / near-white | `#0E1514` / pure-black family |
| `--muted-foreground` | onSurfaceVariant | **darken until ≥4.5:1 on muted+card** (today 4.39:1 fail) | passes today |
| `--gold` | tertiary (accent, sparing) | `#C3A055` — **never as small text on paper** (2.33:1); large/decorative only or darkened text variant | `#C3A055`-family passes on night |
| `--border/--input` | outline / outlineVariant | | |
| `--ring` | focus indicator | passes (5.88:1) | passes |
| scene tokens | (home-only, non-M3) | keep scoped to `/` | keep scoped |

Dynamic color (Android 12+ monet): **not recommended as default.** Sakina's ritual
identity (green/gold) is a brand commitment; offer wallpaper-seeded theming only as an
opt-in later, with the brand themes as default. (Direction option, §9.)

**AMOLED stays.** A true-black theme is rare in well-known mushaf apps and is a genuine
differentiator on Android OLED devices — protect it from the hardcoded-hero-green
regressions (§2 P6) by finishing token discipline.

**Type scale** (new; replaces size+weight improvisation). M3-aligned steps, Arabic
leading rules from current practice (Quran 1.9, Arabic body 1.8 — keep):

| Role | Latin | Arabic | Use |
|---|---|---|---|
| Display | serif (proposed) 34–40px light | Amiri 34px | Page titles, verse headings |
| Headline | 22px | Amiri/Plex 22px | Section titles *that earn one* |
| Title | 16px | 16px | Card/list titles |
| Body | Inter 15–16px / 1.55 | Plex Arabic 15–16px / 1.8 | Reading UI text |
| Label | 12px medium, **sentence case** | 12px medium | Buttons, chips (eyebrows deleted) |
| Quranic | — | Amiri Quran clamp(28–50px) / 1.9 | Ayahs (unchanged — it's right) |

Tabular figures for all prayer/countdown/data text (times tabular-nums; calendar dual
numbers labeled). Line length ≤65ch for translation/body; Quranic lines unconstrained
(centered). `tracking-*` forbidden under `lang=ar` by token rule, not by per-component
reset hacks.

**Shape & elevation:** three-step radius scale (§3) replacing one-offs; elevation via
M3 tonal surfaces first (surface-container ladder from `--background`/`--card`), shadows
only for true overlays (sheets, MiniPlayer, dialogs) — on Android this is both the M3
answer and the GPU-cheap answer vs. blur.

**Spacing:** 4dp base scale (4/8/12/16/24/32/48); screens audited for off-scale values
(`py-14` sections, `mt-8` stacks are on-scale; arbitrary `[26px]` radii and one-off
gaps are the cleanup list). Section rhythm: one vertical rhythm per mode — Read screens
use generous 32–48px between text blocks; Operate screens use 16–24px between control
groups. Same screen must not mix both.

---

## 6. Motion redesign (improve-animations audit way + interaction-design)

Audit method: `improve-animations` **audit** way against its 8 categories, using
`RULES.md` values. Recon facts: no motion library (framer-motion declared, zero imports);
motion lives in CSS keyframes, Tailwind animate utilities, Radix defaults, and bare
`transition` classes. Personality: calm/precise utility — frequency is *high* (hundreds
of taps/day on tasbeeh/player/reader), so severity defaults one notch stricter.

| # | Severity | Category | Finding (evidence) | Redesign fix summary |
|---|---|---|---|---|
| M1 | HIGH | Purpose & frequency | 700ms `fade-up` header + 260ms route fade stack on **every** navigation (~840ms settle) — `tailwind.config.js:105`, `_site.jsx:13` | One entrance system: route transition owns it; headers don't re-animate. Tab switches crossfade ≤200ms |
| M2 | HIGH | Easing & duration | Radix sheet opens 500ms `ease-in-out` (slow-start on response); bare `transition` = default Tailwind curve everywhere, inconsistent with house `0.22,1,0.36,1` | Motion tokens: `--ease-out-expo` (house curve) 200ms small / 300ms sheet; exit-faster-than-enter (sheet close 200ms); extend existing tokens, per skill rule 3 |
| M3 | HIGH | Performance | Progress via `width`/`left`/`top` transitions (MiniPlayer, reader bar, PrayerArc chord-cutting) | `transform: scaleX` with `transform-origin` per direction (RTL-aware: origin flips with `dir`), leaf-component updates via ref for reader bar |
| M4 | HIGH | Physicality/interruptibility | Qibla needle chases sensor with 500ms transition (lags reality; 359°→0° spins long way); pull-to-refresh transitions during drag; sheets can't be dragged though handle drawn | Continuous inputs: no transition (or value-tracking), shortest-angle rotation, transition only when settling; one draggable sheet system |
| M5 | MED | Accessibility | `prefers-reduced-motion` guards only scene + route-enter; `fade-up`/`breathe`/`shimmer`/smooth-scroll/Radix defaults unguarded | Global reduced-motion floor (kill decorative animation, keep opacity/state changes ≤150ms); Android side: honor system animator-duration-scale = 0 same way |
| M6 | MED | Cohesion & tokens | Screens use 150/200/260/300/500/700ms + 2500ms scene crossfade with no scale | Token scale: 120 micro / 200 small / 300 medium / 400 large; scene crossfade ≤600ms or cut |
| M7 | MED | Purpose | Press feedback absent on shared `button.jsx` (`transition-colors` only) — taps feel dead on touch where hover doesn't exist | Press state in the primitive: scale 0.97 + tonal surface shift 120ms, `active:`-based (exists sporadically today — make it the default, interaction-design pattern) |
| M8 | LOW | Missed opportunity | MiniPlayer enter has no exit; saved/bookmark has no confirmation motion; ayah change during playback has no highlight transition | Add: exit mirrors enter (200ms), bookmark check-pop, playing-ayah highlight crossfade — additive, §9 options |

**Missed opportunities (the `find` way, listed separately per audit rules):**
(1) Tasbeeh tap: a 120ms tactile scale + ring sweep already half-exists — finish it as
the app's signature microinteraction (spring, interruptible — rapid taps must not queue).
(2) Reader: ayah-under-playback highlight that *travels* (FLIP-style) instead of appearing.
(3) Continue-card → reader: shared-element-ish hero transition for the surah title
(Android: container transform — the one place Sakina should spend its flourish budget).

**Timing table for implementers** (interaction-design, grounded in house tokens):
micro-feedback 100–150ms · toggles/dropdowns 200–300ms · sheets/pages 300–400ms ·
choreographed (onboarding scenes only) 500ms+. Enter = `cubic-bezier(0.22,1,0.36,1)`;
exit = same curve, ~⅔ duration. No `ease-in` on entrances, ever. Nothing animates on
keyboard/high-frequency paths except the press state itself.

---

## 7. Screen-by-screen redesign directives

| Screen | Redesign directive (keep the good, change the rest) |
|---|---|
| Home | Hero shrinks to ~55–65svh with **visible** scene or static art; next-prayer + Continue enter the first screen; one glass treatment max (hero card), rest tonal; past-prayer times ≥12px at readable opacity; VerseCard Save actually saves (bookmark state visible) and Read deep-links to the verse |
| Quran list | Keep. Add recents/continue slot at top when progress exists (recognition > recall) |
| Quran reader | Tafsir **off by default**, toggled per-ayah or as a sheet; toolbar becomes a labeled bottom-end bar (thumb zone) with ≥48dp targets, metadata once; reciter picker moves into player/settings only; memoize ayah rows + isolate progress leaf |
| Hadith library/collection/section | Collection rows gain counts + filter field (97 rows is a search problem); section cards: real `dir=ltr` English block, grade always visible with one-line legend, prev/next section footer, view modes renamed in plain language with consequences stated |
| Prayer | Before location: single card, single CTA, nothing else (delete pre-emptive settings). After: times are the hero (tabular, large), next highlighted with *live* recomputation, qibla/calendar as linked rows; custom-times/method changes show preview of impact |
| Tasbeeh | Keep dial. Count state per-zikr (no bleed), reset is undoable (snackbar 5s), streak explained in one line, press haptic+ring per §6; all copy localized |
| Player | Replace native select with searchable sheet lists (recents first); labeled speed options, visible selected states everywhere (`aria-pressed`), failure toasts with retry; MiniPlayer ✕ becomes minimize semantics — queue clear moves into player with confirm/undo; next/prev + seek on MiniPlayer |
| Search | Tabs only after first query, tab in URL; error/empty states offer retry + browse fallbacks; suggestions keyboard-navigable; unify skeleton loading (no bare spinners anywhere — one AsyncStatus component, §8) |
| Calendar | Label the encodings (Hijri large + "Hijri" micro-label, Gregorian small), gold-dot legend row, Today button, chevron disabled states at bounds, localized month names |
| Qibla | Denied state keeps a working retry + "open settings" hint; calibration card (figure-8, away from metal) dismissible; accuracy indicator if available; cardinal labels localized; needle tracks sensor 1:1 (§6 M4) |
| Offline | Size shown before download ("Al-Baqarah · 286 ayahs · ~XX MB"), cancel during, per-reciter grouping *visible* (no vanishing downloads), failure names the cause + retry; merge with Settings' second offline journey into one IA |
| Settings | Honest account copy ("saved on this device"); consequential items show consequences (method change previews time shifts; custom-times links to its editor); remove dead azan-voice picker; one home per setting (reader sheet edits the same prefs with same labels) |
| Onboarding | Verse first (step 1 already does this — make it *heard*: one tap plays a short recitation), preferences become skippable defaults-after-value: language → content → theme/reciter/location as "set now or later" with later actually honored in Prayer/Settings |
| Auth | Localized, honest, minimal: email/password only; no Google or MFA theater until they exist; forgot-password copy tells the truth (reset here, now); `/mfa` route deleted or replaced by an explanatory stub |
| Saved/Profile | Loading ≠ zero (skeleton); empty-filter ≠ empty-library copy; saved hadith deep-links to the hadith (scroll+highlight, pattern exists in search); deletes undoable |

---

## 8. Component & engineering redesign (frontend-ui-engineering + code-review standards)

The redesign is mostly a *consolidation*, which is where the code already points:

- **One sheet system.** Radix sheet (500ms ease-in-out), BottomSheet (300ms, fake drag),
  vaul drawer (unused) → one draggable modal bottom sheet (M3 pattern), 300/200ms
  in/out, real drag-to-dismiss, back-press dismiss, focus trapped, `overscroll-contain`.
  Keep Radix dialog for confirmations. Delete vaul path.
- **One async-status component.** ~8 hand-rolled loading/error+retry copies
  (`quran.index`, `hadith.*`, `saved`, `search`…) → one `AsyncStatus` (skeleton /
  error-with-retry / empty-with-next-step) with live-region semantics baked in.
  This single component fixes three round-1 findings at once (divergent loading,
  silent errors, missing live regions).
- **One button contract.** `ui/button.jsx` gains press feedback, ≥44px visual /
  48dp hit area, `aria-pressed` support for toggles, and variant discipline
  (filled/tonal/outline/text ≈ M3 buttons) — every chip row and toolbar inherits it.
- **Token discipline enforced by lint, not reviews:** no raw hex in components
  (prayer/player heroes), no arbitrary radii outside the scale, no `tracking-*` under
  `lang=ar` components. The 21 unused deps + ~27 dead `ui/` wrappers from round 1 are
  deleted in the same pass — a redesign on top of dead scaffolding just inherits it.
- **AGENTS.md constraints honored:** local-only accounts stay (copy becomes honest
  about it), `ssr:false` stays scoped to authed/auth pages, zod-validated server fns
  stay (and gain the encode/allowlist tightening + cache headers from round 2 —
  the Android shell will hammer these endpoints; caching policy is a *design*
  requirement for offline-first behavior, `ui-ux-pro-max` P3).
- **State completeness checklist per screen** (frontend-ui-engineering): loading ·
  empty · error · success · permission-denied — every screen in §7 names all five or
  explicitly N/A. Today permission-denied exists only as a silent spinner-stop
  (onboarding location) and a terminal text block (qibla).

---

## 9. Android platform requirements (the part a web-only redesign misses)

These are not optional polish; each one changes design decisions above:

1. **Background audio is a native feature, full stop.** WebView/Web Audio pauses when
   the app backgrounds or the screen locks. Recitation that stops when the pocket
   closes is a broken product. Android needs a foreground media service + MediaSession
   (lock-screen/notification controls, audio focus ducking). Design implication: the
   player UI is a *remote control* for a native service — queue, sleep timer, and
   progress must persist in durable storage and survive process death. Sleep-timer
   and "continue where I left off" copy must match what the service guarantees.
2. **Prayer alerts need exact alarms.** Android 12+ requires `SCHEDULE_EXACT_ALARM`
   (user-granted), Android 13+ needs `POST_NOTIFICATIONS`. The current 30s poll
   (`prayer.jsx:119-131`) cannot exist on Android. Design implication: onboarding asks
   for notification/alarm permission *in context* (after location, with the
   "never leave your device" privacy line already written), with a graceful
   "reminders off" state that doesn't guilt-trip. Azan voice choice becomes real here.
3. **Storage durability.** `localStorage`/IndexedDB in a WebView can be evicted under
   storage pressure — accounts, progress, downloaded audio included. Either move
   durable state to native storage (DataStore/files) behind the same JS API, or design
   copy/flows that survive loss (export/import, honest "on this device" framing).
   The current phantom-success offline download (round 2) is exactly the failure this
   prevents.
4. **Predictive back + directional transitions** (§4/§6). Also: hardware back from
   reader/search must pop routes, never exit the app unexpectedly; `/mfa`-style dead
   routes must not exist to be backed into.
5. **Splash + adaptive icon.** The shield mark in `AppShell.jsx:73-75` is the icon seed:
   single-color shield on Deep Green `#114034` adaptive icon (foreground/background
   layers), splash = same mark on themed background (per light/dark), no branding
   text. Cheap, and it makes the app feel native from the launcher.
6. **Fonts & scenes as bundled assets.** Self-hosted subsetted woff2 (Amiri Quran,
   Amiri, IBM Plex Sans Arabic, Inter/serif pick) in the APK; scene imagery compressed
   WebP/AVIF, single active layer. Removes Google-Fonts network dependency (offline
   first-launch works) and the render-blocking stylesheet.
7. **Haptics & system integration:** tasbeeh tap → platform haptic tick (already
   vibrates via web — make it a designed mapping: tick per tap, soft success at
   target); share intents for ayah/hadith (already have copy/share actions — route
   them through native share sheet in shell); calendar events → optional system
   calendar entries? (direction option, not core).
8. **Large screens/foldables:** rail ≥600dp already; reader could go two-pane
   (translation beside Arabic) at ≥840dp — the dir/ltr fix (§7) is a prerequisite.

---

## 10. Phased roadmap (improve: leverage-ordered initiatives)

| Phase | Initiative | Why this order |
|---|---|---|
| **0** | Capture `DESIGN.md` from tokens + this review's §5 decisions (impeccable `document`/`init`) | One written source of truth; unblocks both web work and any Android implementation; stops radius/hex drift at the root |
| **1** | Token & chrome consolidation in web: shape scale, tonal surfaces (blur cut to hero-only), type scale + eyebrow deletion, one sheet, one button contract, one AsyncStatus, motion tokens + press feedback, reduced-motion floor | Ships value in the current WebView immediately; every item is visible polish *and* Android parity groundwork |
| **2** | Screen redesigns per §7, prioritized: reader (tafsir default, toolbar) → prayer (state honesty) → player (picker, MiniPlayer) → hadith nav → auth honesty → calendar/offline/onboarding details | Reader and prayer are the daily surfaces; auth is small and trust-critical |
| **3** | Android shell: wrap (Capacitor/TWA/native WebView — decision §11), edge-to-edge, themed system bars, splash/icon, predictive-back transitions, native share/haptics | Presentation parity; cheap once Phase 1 motion/nav contracts exist |
| **4** | Native capabilities: background audio service + MediaSession, exact-alarm prayer alerts, durable storage migration, bundled fonts/assets | The features a WebView cannot fake; gated on the storage/API contracts from Phase 1 |
| **5** | (Optional) Native UI rewrite in Compose consuming `DESIGN.md` tokens — only if product demands native performance/feel beyond the shell | Decision deferred until Phase 3–4 evidence exists |

**Direction options** (kept separate from the ranked list, per `improve`): dynamic
color from wallpaper (recommend: opt-in only, brand themes default); tablet two-pane
reader; calendar-event export. Each is a product call, not a defect.

---

## 11. The one decision to make before Phase 3

**Wrap vs. rewrite.** Sakina's UI is already web technology (`index.css` comments
reference the WebView explicitly), so the honest options are:

- **A. Web UI + Android shell (recommended first).** Phases 0–2 redesign the web UI;
  Phase 3 wraps it; Phase 4 adds native bridges only where the platform demands
  (audio, alarms, storage). Fastest path to a real Android app; design system stays
  single-sourced.
- **B. Native rewrite (Compose) consuming `DESIGN.md`.** Best long-term feel and
  platform integration, at 2–3× the cost, and every screen in §7 gets designed twice.

Recommendation: **A now, B only if Phase-4 evidence (jank, WebView limits) demands it.**
Either way, Phase 0 (`DESIGN.md`) is required — it is the contract that makes A and B
both possible without a second design pass.

---

## Appendix — skill-by-skill traceability

- **impeccable** — Modes (§1), Nielsen/cognitive-load/persona scoring (§1), refine-vs-redesign verdict (header), `DESIGN.md` capture (Phase 0), brief-wins applied to ui-ux-pro-max output (§2 P4).
- **frontend-design** — Generic-tell audit (§1), two-pass plan + self-critique (§1), restraint rule applied to hero/scene (§§1, 7), copy-as-design in auth/settings fixes (§§2 P8, 7).
- **ui-ux-pro-max** — Priority order 1–10 as §2's structure; searches run and reported honestly (pattern/palette rejected with reason, minimalism+RTL corroborated, back-behavior + safe-area + Compose navigation adopted); 48dp/44px, contrast, reduced-motion checks.
- **frontend-ui-engineering** — AI-aesthetic table mapped to findings (§2 P6/§8), component contracts (§8), five-state completeness (§8), reference-led quality handled via `DESIGN.md` (§5).
- **better-ui** — §3 verbatim: concentric radius rule, shadows-vs-borders, hover guards, icon stroke table, `currentColor`, overscroll-contain, image outlines, optical nudges.
- **improve-animations** — Audit way (§6): 8-category table, severity by frequency, token-extension rule, missed opportunities listed separately; feel-checks (real device, slow-motion) noted as required verification, not guessed.
- **interaction-design** — Timing/easing tables grounded into §6 tokens; press/ripple feedback patterns (§6 M7), skeleton-over-spinner (§8), gesture conflicts (§4: sheet drag vs system back vs pull-to-refresh).
- **improve** — Whole structure: recon → parallel audits → vetting (incl. discarding my own magenta-label misread from round 1 via computed styles) → leverage-ordered initiatives (§10), direction options separated (§10).
- **code-review** — Standards axis: `AGENTS.md` constraints preserved (§8); spec axis: "will ship as Android" treated as the spec the design is reviewed against (§§4, 9).

*Evidence basis: rendered screenshots of every route (desktop Arabic/dark) + code traces
from the round-2 audits summarized in §§1–2, 6, 8. Not verified: phone-width rendering
(no mobile viewport in this environment — §7 mobile claims rest on code), frame rates on
real Android hardware, TalkBack behavior. Those checks belong to Phase 1 acceptance.*


---

## 12. Second design + logic review (December 2026)

### Requested reference: rendered visual anatomy
The supplied player image is an actual soundtrack progress visualizer, not a seek slider decorated with equalizer bars. Its silhouette is an irregular, composed waveform (short/long stems with quiet valleys), drawn behind the progress and clipped by an advancing vertical playhead. The elapsed portion changes to warm amber; the not-yet-played portion stays muted. A fine horizontal centerline ties the stems together, the playhead is high contrast and has a restrained glow, and elapsed/remaining time sit directly under the visual. The outer player surface is dark and quiet so the waveform has the attention. It does not show a floating logo card, loud gradients, or continuously random bar heights.

The previous Sakina LiveWave failed the core request despite containing 52 vertical bars: its programmatic heights were deterministic but unrelated to the current audio's duration/position; the left-side time direction was not mirrored in RTL; every bar's opacity/scale pulsed around the head, making it read as an equalizer; it used an always-mounted requestAnimationFrame chain with a `lastWritten` comparison made after assigning the value (so the comparison was always zero); click and drag used different behavior and could double-seek; and progress advancement depended on `timeupdate`, which browsers emit at coarse intervals. This is why the new progress control must be a waveform *timeline*, while the small playback badge/equalizer is a separate component. Do not describe generated bars as decoded acoustic samples: a deterministic per-track waveform is a preview silhouette until actual PCM peaks are available from a trusted audio source.

### Evidence-based findings (all current code rechecked)

| ID | Finding | Evidence | Severity / work |
|---|---|---|---|
| P0 | The player is controlled by **two clocks**: audio is the playback source of truth, but React `timeupdate` (browser-throttled) publishes current time. A visual timeline driven only by this state stutters. | `src/lib/player.jsx` `audioProps.onTimeUpdate`; `src/components/player/LiveWave.jsx` RAF | Critical, M |
| P0 | The new clock sample must be reset on play/pause/seek/speed/source switch; otherwise extrapolated progress drifts, jumps at pause, and lies after a seek. A playback progress RAF must also stop on pause/unmount and avoid restarting on every `currentTime` render. | `src/lib/player.jsx` `toggle`, `seek`, `setSpeed`, two-element handoff; `LiveWave.jsx` refs/effect | Critical, M |
| P0 | Audio volume restoration/fades interact: setting each media element's `volume` prop on every render or resetting fade to 1 defeats persistent volume. Both active and preloaded idle elements must receive the preference; ayah fade multiplies target volume, it must not become a second independent master level. | `src/lib/player.jsx` `resetVolume`, `fadeIn`, `setSource`, `audioProps` | Critical, M |
| P1 | Seek interaction is not one coherent gesture: pointer-up/click can dispatch duplicate seeks; cancellation/lost capture needs rollback; click-to-seek and drag-preview-then-commit must be explicitly distinct. Screen reader slider semantics need direction-aware keyboard adjustment and correct displayed value during drag. | `src/components/player/LiveWave.jsx` pointer handlers, role/ARIA | High, S–M |
| P1 | The audio visual is rendered at 72 bars in a 48px-wide icon slot in the full player; bars have no real width before flex shrink and make a bright square of pixels instead of the intended small mark. The track uses a 30px cover radius and injected CSS duplicates visual rules. | `player.jsx` `AudioEqualizer bars={16}`; `AudioEqualizer.jsx`; `index.css` duplicate append blocks | High, S |
| P1 | Audio error copy is hardcoded in English at the provider and only one underlying audio error is shown; retries and terminal state are not separated. Hadith speech failures (custom endpoint 404/CORS/audio decode) silently fallback without telling user which source is active. | `src/lib/player.jsx` error streak; `src/lib/speech.js`; `HadithVoiceSection.jsx` | High, M |
| P1 | Speech endpoint API is not a reliable cross-provider contract. Piper/Kokoro/Coqui have different payloads and output handling; endpoint must declare compatible request shape/response type and validate audio media before playback. TTS endpoint URL is user-controlled: make network destination consent explicit, never send untrusted hadith text to an endpoint without a clear opt-in. | `src/lib/speech.js` POST `{text,lang,voice,speed}` then assumes any blob is playable | High, M |
| P1 | The Hadith open-source voice picker lets the user type only endpoint (and voice text) but advertises compatibility across engines that is not guaranteed; don't present a brand list as built-in providers. Provide a precise adapter profile (generic JSON/audio, Piper, OpenAI-compatible, or documented custom), timeout, test result, and privacy statement. | `HadithVoiceSection.jsx`; `speech.js` | High, M |
| P1 | Home's three backgrounds currently meet at negative margins, which visually blends them, but their lattice IDs are repeated inline (`sakina-khatam`) and multiple SVG copies can resolve to the wrong `<pattern>` definition. Generate unique IDs per lattice instance. | `src/components/ui/IslamicPatterns.jsx` `KhatamLattice` static `id` | High, S |
| P1 | Mushaf paged mode currently groups only ayahs from the current surah. A real Quran page often crosses a surah boundary; the app's `surah.ayahs`-only reader API cannot produce a full 604-page mushaf. The page label is correctly sourced from API data, but the interaction is a surah-slice carousel, not a real page-by-page Madinah Mushaf. | `src/components/quran/MushafView.jsx` `pages` groups `surah.ayahs`; `quran.$surahId.jsx` fetches single surah | High, L–XL (requires data/API model decision) |
| P1 | Mushaf carousel only handles swipe/buttons and auto-turn; lacks restoration to the URL target/last read page, a page number/juz jump, explicit selected-ayah action feedback, and does not apply the global reading-background choice to the page paper in all themes. `onSelect` click is span-based and no button semantics. | `MushafView.jsx`; `quran.$surahId.jsx` targetAyah, reader settings | High, M |
| P2 | Quran settings are duplicated between global Settings and in-reader bottom sheet; the in-reader sheet has static Arabic, redundant `open ? ... : ...` class, and duplicates prayer calculation setting unrelated to reading. The global setting named “Quran font size” should not silently imply hadith or app text size. | `ReaderSettingsSheet.jsx`; `settings.jsx` | Medium, M |
| P2 | Every section of Home remains card-stack content (VerseCard, ContinueCard, virtue, zikr, hadith); gradients plus geometric tile plus card boundaries layer decorative systems rather than a single typographic hierarchy. The home design should be a single editorial flow: a compact prayer timeline, Continue strip, one calm verse folio, and grouped tools; background palette shifts between 3 vertical zones with soft masked boundaries, not layered gradients on every child card. | `src/routes/_site/index.jsx`; `index.css`; rendered screenshot `artifacts/home-current.png` | Medium, M |
| P2 | Player's top right now has four 44px targets (settings, add, queue) that crowd the narrow mobile header; settings should be a secondary overflow/menu or player configuration sheet. The player currently uses 100vh+ scroll stack on short phone screens; controls can drop below fold, particularly with the new volume slider. | `src/routes/_site/player.jsx` and `artifacts/player-final.png` | Medium, M |
| P2 | Player doesn't expose a persistent track identity, current chapter/ayah reference and reciter in one unmistakable hierarchy; queue panel is hidden under the separate Queue button, while core controls and loop/speed/timer share equal visual weight. | `src/routes/_site/player.jsx` | Medium, M |
| P2 | Responsive page size and token coverage are weak for a future native app: global CSS duplicates `.player-cover`, `.mushaf-paper`, and `.page-turn-control` definitions and includes raw light/dark values. One source of CSS semantics is required before parity work. | `src/index.css` appended rules at end and definitions 256–349 | Medium, M |
| P2 | Home’s location prompt presents prayer times as a large hero CTA but no “not now” explanation for privacy/permission; date and prayer countdown need stable design under location denial, offline, and midnight rollover. | `HomeHero.jsx`, `index.jsx` | Medium, M |
| P2 | Native platform is not present in repository (no Gradle/Kotlin, Swift/package, or Android app files found); Android/iOS quality claims cannot be verified here. Web MediaSession action support does not equal a background media service, audio focus, lock-screen artwork, or iOS background-mode entitlement. | root project scan; `src/lib/player.jsx` Web MediaSession effect; `AGENTS.md` native bridge contract | Blocker for native parity, L |
| P2 | No tests are configured; lint/build cannot catch playback seek/loop/handoff/volume races or mushaf cross-surah pagination. Introduce deterministic unit tests for clock/seek and queue transitions plus browser interaction tests before making the playback engine more complex. | `package.json` scripts | High, M |

### Design contract for the now-playing waveform
```text
quiet controls / title / reciter
   irregular, track-seeded waveform silhouette
   unplayed = quiet ink         played = brass
   hairline center baseline; 2–3px playhead + low-glow halo
 elapsed / total                              remaining
```

- This is not the little equalizer icon and not a native-looking round thumb slider; it is a seekable waveform timeline.
- Bar heights are generated from a seeded, bounded visual envelope, are visually stable for an item, and never jitter all at once. Progress changes the played mask and advances the playhead; only a small local neighborhood receives subtle amplitude shimmer while playing.
- Use a canvas or SVG only if there is measured need. Current 72 CSS bars can remain a DOM visualization, but no layout properties animate; update via a clamped RAF at 20–30Hz or transform/opacity at 60Hz when tested on low-end WebView. Pause the loop on pause, tab hidden, reduced motion, and cleanup.
- Pointer-down previews the thumb and timestamp; pointer-up commits a single seek. Cancel/lost capture reverts. Tap seeks once. RTL should have timeline start at the right and time labels at right-start/left-end. Keyboard: arrows ±5 seconds, shift-arrows ±30; Home/End; `aria-valuenow`/text reflect drag preview. The screen-reader label gives surah, ayah, and time where possible.
- If true decoded peak data is ever supported, store normalized peak envelopes alongside offline audio metadata; keep the visualizer deterministic while no sample data exists.

### Design contract for a real Mushaf
A sincere physical-book recreation requires correcting the data model first: full Quran page records indexed by canonical page number with each page's ordered ayah references, page-start surah/running heads, juz/hizb markers, basmala/cartouche rules, and page-faithful Arabic edition/font. Single-surah reader payload cannot create cross-surah canonical pages. Use a standard source edition (Madinah 604-page), preserve ayah references and source/licensing attribution, and add an explicit “page mode is by surah slice” disclosure until that data exists. Only then style the physical two-page spread/book gutter or single page for phone, bookmark page, tap ayah, select action sheet, audio-follow page turn, page slider/jump, restore last page, translation/tafsir layers, and reduced-motion page changes. Do not claim exact Madinah page fidelity merely from a gold border and rosette.

### Review methodology and limits
- Applied the installed UI skill sets: `frontend-design`, `improve-animations` (audit lens), `improve` (audit), `better-ui`, `ui-ux-pro-max`, `interaction-design`, `impeccable` (critique lens), `frontend-ui-engineering`, and `code-review` (logic/conformance review, not branch-diff mode). Existing `DESIGN-REVIEW.md` used as evidence, then validated claims against current code.
- Inspected the user's linked FTCD image directly; inspected the current player and homepage screenshots. Dribbble design reference was reached, but its page is a protected page and could not be assessed as a rendered prototype. This review intentionally does not claim a pixel-for-pixel reference study.
- Web browser capture showed empty `/player` because the no-session browser has an empty local player queue. Player visuals are inspected in code and prior screenshot; true listening/seek motion, voice endpoint success, actual phone, TalkBack/VoiceOver, and an installed native Android/iOS build are **not verified**.
- Not a full app-wide security audit or a complete code audit of every feature. Scope is player/progress animation, home, Mushaf, settings/speech integration, app shell and native readiness.


---

## 12. Second design + logic review (December 2026)

### Requested reference: rendered visual anatomy
The supplied player image is an actual soundtrack progress visualizer, not a seek slider decorated with equalizer bars. Its silhouette is an irregular, composed waveform (short/long stems with quiet valleys), drawn behind the progress and clipped by an advancing vertical playhead. The elapsed portion changes to warm amber; the not-yet-played portion stays muted. A fine horizontal centerline ties the stems together, the playhead is high contrast and has a restrained glow, and elapsed/remaining time sit directly under the visual. The outer player surface is dark and quiet so the waveform has the attention. It does not show a floating logo card, loud gradients, or continuously random bar heights.

The previous Sakina LiveWave failed the core request despite containing 52 vertical bars: its programmatic heights were deterministic but unrelated to current audio duration/position; the left-side time direction was not mirrored in RTL; every bar's opacity/scale pulsed around the head, making it read as an equalizer; it used an always-mounted requestAnimationFrame chain with a `lastWritten` comparison made after assigning the value (so the comparison was always zero); click and drag used different behavior and could double-seek; and progress advancement depended on coarse browser `timeupdate` events. The progress control must be a waveform timeline, while the small playback badge/equalizer is a separate component. Do not describe generated bars as decoded acoustic samples: a deterministic per-track waveform is a preview silhouette until actual PCM peaks are available from a trusted audio source.

### Evidence-based findings (all current code rechecked)

| ID | Finding | Evidence | Severity / work |
|---|---|---|---|
| P0 | Progress visual is tied to two clocks. Audio is source of truth, but React `timeupdate` (browser-throttled) publishes current time, so RAF seeded from this state stutters. | `src/lib/player.jsx` `audioProps.onTimeUpdate`; `src/components/player/LiveWave.jsx` RAF | Critical, M |
| P0 | A true animation clock must reset on play/pause/seek/speed/source switch; otherwise extrapolated progress drifts, jumps on pause, and lies after a seek. Its RAF must stop on pause, hidden tab, reduced motion, and cleanup; it must not restart on each audio tick. | `src/lib/player.jsx` `toggle`, `seek`, `setSpeed`, dual-element handoff; `LiveWave.jsx` refs/effect | Critical, M |
| P0 | Volume restoration/fades interact: resetting per-element fade to 1 defeats persistent volume. Active and preloaded idle elements must both receive the preference; ayah fade multiplies target volume, not an independent master level. | `src/lib/player.jsx` `resetVolume`, `fadeIn`, `setSource`, `audioProps` | Critical, M |
| P1 | Seek gesture is not one coherent interaction: pointer-up/click can double-seek; cancellation/lost capture needs rollback; tap seek and drag-preview/commit must be distinct. Screen-reader slider semantics need correct drag value and direction-aware keyboard adjustment. | `src/components/player/LiveWave.jsx` pointer handlers, role/ARIA | High, S–M |
| P1 | Equalizer is shown as 16 bars inside a 48px icon slot; flex shrink turns it into a square block instead of the reference's slim, varied lines. CSS `h-full` plus `scaleY` also means the small unequal bar silhouettes are visually unclear. | `player.jsx` `AudioEqualizer bars={16}`; `AudioEqualizer.jsx`; `index.css` | High, S |
| P1 | Audio errors are hardcoded English in provider and expose one error string despite different retry/fallback/terminal states. Hadith custom endpoint failures silently fall back without stating which source was used. | `src/lib/player.jsx` error streak; `src/lib/speech.js`; `HadithVoiceSection.jsx` | High, M |
| P1 | Open-source TTS API is not a shared provider contract. Piper/Kokoro/Coqui may differ in payload, response shape and audio type. An endpoint must declare its adapter profile, validate response, timeout, show test results and privacy; user's private hadith text must not be posted to a custom server without clear opt-in. | `src/lib/speech.js` JSON POST `{text,lang,voice,speed}` then assumes arbitrary blob is playable | High, M |
| P1 | Hadith open-source voice UI makes a user-configured endpoint appear like built-in provider support. Don't advertise provider names as drop-in compatible. Offer named API profiles (generic JSON/audio, Piper, OpenAI-compatible, documented custom), server/speaker id, timeout, local fallback and privacy notice. | `HadithVoiceSection.jsx`; `speech.js` | High, M |
| P1 | Home sections visually blend through negative margins, but each lattice SVG reuses static `id="sakina-khatam"`; multiple instances may reference another pattern. IDs must be unique with `useId`. | `src/components/ui/IslamicPatterns.jsx` `KhatamLattice` static pattern id | High, S |
| P1 | Current Mushaf grouping is only ayahs in one surah; a canonical 604-page mushaf page can span a surah boundary. A single-surah API cannot render true canonical pages. Current UI is a surah-slice carousel, not a page-faithful Madinah Mushaf. | `src/components/quran/MushafView.jsx` grouping `surah.ayahs`; `quran.$surahId.jsx` fetches one surah | High, L–XL; data/API decision required |
| P1 | Mushaf paged mode has swipe/buttons/auto-turn but no last-page restoration or page/juz jump, page view lacks a true bound to the reading background in every theme, and clicking a Quran text span has no native button semantics/pressed state. | `MushafView.jsx`; `quran.$surahId.jsx` targetAyah/settings | High, M |
| P1 | The in-reader settings sheet duplicates global settings, is static Arabic, has redundant `open ? ... : ...` styling, and includes prayer-method configuration unrelated to reading. Quran font scale is not a general app type-size preference. | `src/components/quran/ReaderSettingsSheet.jsx`; `settings.jsx` | High, M |
| P2 | Home is still a collection of equal card primitives (VerseCard, ContinueCard, virtue, zikr, hadith); three gradient zones plus lattices plus card borders mean several decorative systems compete. Shift to an editorial reading flow: compact prayer timeline, Continue strip, one verse folio grouped tool links, three soft background sections. | `src/routes/_site/index.jsx`; `index.css`; `artifacts/home-current.png` | Medium, M |
| P2 | Player header has settings/add/queue controls crowding a narrow phone; volume plus transport/utility row can push content below fold on short screens. A primary focus layout should reserve artwork/text, waveform, transport first, then compact utilities. | `src/routes/_site/player.jsx`; `artifacts/player-final.png` | Medium, M |
| P2 | Track identity is incomplete in the player hierarchy; active surah/ayah, reciter, collection and overall queue title need a consistent title/subtitle contract without dots/templates. Timer/loop/speed currently compete in one equal-weight utility row. | `src/routes/_site/player.jsx` | Medium, M |
| P2 | Appending CSS finishing blocks created duplicated `.player-cover`, `.mushaf-paper`, `.page-turn-control` rules and raw values; must consolidate to one semantic component layer before Android parity. | `src/index.css` appended blocks and original rules around 250–349 | Medium, M |
| P2 | Prayer/location denial and offline states need a complete calm home: keep next-prayer/Continue visible even when location or API is unavailable; explain permission, never leave empty hero holes. Midnight rollover/timezone behavior must be tested. | `HomeHero.jsx`, `index.jsx`, prayer/time libs | Medium, M |
| P2 | No Android/iOS project is present, so claims of mobile-native parity would be misleading. A Web MediaSession API is not a background media service, audio focus, lock-screen controls, or iOS background-mode entitlement. | root scan finds no Gradle/Kotlin/Swift project; `src/lib/player.jsx` Web MediaSession; `AGENTS.md` | Native parity blocker, L |
| P2 | No tests configured; lint/build cannot expose seek/loop/handoff/volume races or cross-surah page layout. Add deterministic clock/seek/queue tests and browser-level user interactions before more playback-engine complexity. | `package.json` test scripts absent | High, M |

### Design contract for the now-playing waveform
```text
quiet controls / title / reciter
   irregular, track-seeded waveform silhouette
   unplayed = quiet ink         played = brass
   fine baseline; crisp 2–3px playhead + low glow
 elapsed / total                              remaining
```

- This is a seekable waveform timeline, not the little equalizer icon and not a native round-thumb range decorated with bars.
- Bar silhouette is generated deterministically per track, bounded in height, and stable throughout play. Playback progress changes the played mask and playhead; only a small neighborhood gets subtle shimmer. Bars do not all bounce at once.
- 72 DOM bars can work if measured; do not use continuous CSS filters/shadows. Update at bounded rate, pause when not needed/offscreen/reduced-motion, and animate transform/opacity (the bar fill is a progress-state change). If a real decoded peak source is later supported, cache normalized PCM envelopes with offline audio metadata.
- Pointer-down previews the time and playhead; pointer-up commits once. Tap seeks once. Cancel/lost capture rolls back. RTL starts from the right; elapsed/remaining labels follow the visual. Keyboard uses arrows ±5 sec, shift-arrows ±30, Home/End; ARIA current value follows the preview, with the surah/ayah and time in its accessible description.

### Design contract for a real Mushaf
A physical Mushaf recreation requires correcting the data model first: Quran-wide canonical pages indexed by page number, each page's ordered ayah references (including cross-surah), juz/hizb marks, page-start surah/running heads, correct basmala/cartouche rules, and a documented Arabic edition/font. A single-surah payload cannot create all canonical page compositions. Until this exists, label the mode as a surah excerpt paged by source page metadata; do not claim precise Madinah page fidelity from a gold border and rosette. With proper page data: design phone single page and tablet two-page spread, gutter/leaf thickness, page number, page/juz jump, bookmarks, selected-ayah action sheet, translation and tafsir layers, reading progress restore, audio-follow page turns, and reduced-motion behavior.

### Product-wide design contract
- Keep the emerald/brass/Amiri identity and the three themes; retire the superficial geometry/glass stack as the main design move. Read mode is quiet; player and other operate surfaces are precise. Home gets the one memorable layered sanctuary background, with clean low-chrome content.
- Player has five explicit states: empty, preparing/buffering, playing, paused, audio error. Main action is play/pause; next/previous and seek are next in the thumb/visual hierarchy. Queue/repeat/speed/sleep are secondary and configurable. User preference changes never hide an essential player control; low-motion and full-motion modes honor OS reduced motion.
- Components use shared touch sizes, focus states, RTL-safe logical layout, haptics where native bridge supports them, and no hover-only affordances.
- Settings is the source of user-selectable preferences, but each screen can expose a contextual shortcut. Don't maintain competing values; global labels/units/options remain the same across reader and settings.

### Review methodology and limits
- Applied the installed UI skill sets: `frontend-design`, `improve-animations` (audit), `improve` (audit), `better-ui`, `ui-ux-pro-max`, `interaction-design`, `impeccable` (critique), `frontend-ui-engineering`, and `code-review` (logic/conformance, not fixed-point branch mode). Existing DESIGN review was used as prior evidence; findings were rechecked against current code.
- Inspected the linked FTCD image directly. The Dribbble link loaded a protected page and couldn't be examined as a rendered prototype. Reviewed rendered homepage/player screenshots and inspected a fresh player capture: `/player` was empty because its local queue has no persisted seed track. So interactions/real playback and the user's current queue remain unverified; I won't invent a playable result.
- No real mobile device, TalkBack/VoiceOver, audio endpoint, Android/iOS shell or production background playback was available. This review covers player/home/Mushaf/settings/speech contracts and native readiness, not every server/security/auth feature.
