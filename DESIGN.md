# Sakina Design System (`DESIGN.md`)

Single source of truth for Sakina across **Web**, **Android**, and **iOS**.

## 1. Visual Identity & Modes

Sakina is a calm, sacred companion anchored in **deep emerald (`#114034`)**, **brass gold (`#C3A055`)**, and **Amiri Quran** typography across three first-class themes: **Light**, **Dark**, and **AMOLED**.

- **Read Mode** *(Quran, Mushaf, Hadith, Calendar)*: The sacred text is the interface. Chrome recedes on scroll/focus; generous breathing room; zero decorative clutter.
- **Operate Mode** *(Home, Prayer, Qibla, Tasbeeh, Player, Offline, Search, More, Settings)*: Tonal surfaces, tabular numerals, clear hierarchy, ≥44–48px touch targets, and instant tactile press feedback (`active:scale-[0.97]`).

## 2. Color Tokens → Material 3 & iOS Mapping

All semantic tokens live in [`src/index.css`](src/index.css). Components must use semantic Tailwind tokens — never raw hex.

| Token | M3 Role | Purpose |
|---|---|---|
| `--background` | `background` | Page canvas (Light `#FAF8F5`, Dark `#0E1514`, AMOLED `#000000`) |
| `--card` | `surfaceContainer` | Elevated cards and sheets |
| `--primary` | `primary` | Deep green (Light) / Emerald (Dark & AMOLED) |
| `--primary-foreground` | `onPrimary` | Ink on primary actions |
| `--gold` | `tertiary` | Brass accent (sparing) |
| `--gold-foreground` | `onTertiary` | Dark ink on gold CTAs (`>7:1` contrast in all themes) |
| `--scene-gold` | *(home scene)* | Luminous gold (`42 75% 74%`) readable over night/day/asr gradients |
| `--scene-ink` | *(home scene)* | Warm paper ink over Home nature scenes |
| `--scene-veil` | *(home scene)* | Contrast scrim behind Home scene typography |
| `[data-reading-bg="sepia"]` | *(reader)* | Warm mushaf paper in Light; warm dark sepia in Dark & AMOLED |
| `--muted-foreground` | `onSurfaceVariant` | Secondary copy (`≥4.5:1` on surface) |
| `--border` / `--input` | `outlineVariant` | Structural dividers and input boundaries |
| `--ring` | focus ring | Visible keyboard/focus indicator |

## 3. Typography

- **Arabic Sacred Text:** `Amiri Quran` (`clamp(28px, 8vw, 50px)`, leading `1.9`).
- **Arabic Display / UI:** `Amiri` (display) + `IBM Plex Sans Arabic` (UI body, leading `1.8`).
- **Latin UI:** `Inter` (body, leading `1.55`).
- **Rules:** Never apply letter-spacing (`tracking-*`) under Arabic (`html[lang="ar"]` resets it automatically). Use `tabular-nums` on prayer times, countdowns, and tasbeeh counters. Floor UI text at `11–12px`.

## 4. Shape, Elevation, Icons & Touch

- **Radii (3-step scale):** `12px` (chips/inputs/controls), `20px` (cards/rows/dialogs), `28px` (hero cards & bottom sheets). Follow concentric nesting (`outerRadius = innerRadius + padding`).
- **Touch targets:** Minimum `44px` (iOS) / `48dp` (Android) hit area via explicit size or `after:-inset-*` hit slop.
- **Hover discipline:** `future: { hoverOnlyWhenSupported: true }` is enabled in `tailwind.config.js` so touch taps never latch stuck hover states.
- **Icons:** Lucide (`currentColor`), stroke `1.6` default / `2.0` active. Mirror only directional navigation icons (`ltr:rotate-180` / `rtl:rotate-180`); never mirror media/compass icons.
- **RTL:** Always use logical utilities (`start-*`, `end-*`, `ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `border-e`).

## 5. Motion Scale

House easing: `cubic-bezier(0.22, 1, 0.36, 1)`.

- **120–150ms:** press detent (`active:scale-[0.97]`), micro-feedback, compass tracking.
- **200ms:** toggles, chips, sheet/overlay exits (exit faster than enter).
- **300ms:** bottom sheets (`vaul`), nav hide/show, route crossfades.
- **Performance rule:** Animate only `transform` and `opacity` (never `width`, `height`, `left`, or `top`). Honor `prefers-reduced-motion: reduce` globally.

## 6. Information Architecture (5-Tab Phone Bar)

1. **Home (`/`)** — Next prayer arc & countdown, continue ayah, verse of day, daily virtue, zikr strip.
2. **Quran (`/quran`)** — 114 surahs, search, continue reading → immersive reader (`/quran/$surahId`).
3. **Hadith (`/hadith`)** — Collections → sections → bilingual cards with audio & bookmarks.
4. **Prayer (`/prayer`)** — Segmented bar switching **Times (`/prayer`)**, **Qibla (`/qibla`)**, and **Calendar (`/calendar`)**.
5. **More (`/more`)** — Hub for **Tasbeeh**, **Player**, **Offline Library**, **Saved & Notes**, **Profile**, and **Settings**.

## 7. Android & iOS Integration Contract

Keep the web bundle free of platform SDKs (per `AGENTS.md`). Native shells communicate via `window.SakinaNative` consumed by [`src/lib/nativeBridge.js`](src/lib/nativeBridge.js) (haptics, share sheet, status-bar tinting).
