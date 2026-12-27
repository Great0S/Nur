# AGENTS.md

## Project Context

Sakina is a TanStack Start app (React 19, plain JavaScript — no TypeScript): file-based routes, server functions, and server-side rendering by default. Do not add external platform SDKs, Vite plugins, CLIs, or virtual modules for them.

Accounts and saved records (bookmarks, reading progress, tasbeeh) live in the browser via `src/lib/account.js`. Quran, hadith, and prayer content is loaded by server functions in `src/lib/server-fns.js` from public APIs.

## Key Files

- `src/routes/__root.jsx`: the HTML document and providers. There is no `index.html`.
- `src/routes/*.jsx`: one page per file. `src/routeTree.gen.ts` is generated — never edit it.
- `src/lib/server-fns.js`: server functions the pages call.
- `src/lib/account.js`: local sign-in and saved records.
- `src/lib/AuthContext.jsx`: `useAuth()` after hydration.
- `src/start.js`: the Start instance, including local server-side error-logging middlewares (log to `console.error`, rethrow unchanged).
- `src/server.js`: the Worker entry (TanStack Start's default handler). Keep it as `main` in `wrangler.jsonc`.
- App chrome wraps `<Outlet />` from layout routes (`_site.jsx`, `_authed.jsx`). Auth pages stay outside that chrome.
- `vite.config.js`: `cloudflare({ viteEnvironment: { name: "ssr" } })`, `tanstackStart()`, `react()`. Do not remove or reorder them.
- `wrangler.jsonc`: Worker entry, compatibility date, and `nodejs_compat`.

## Authentication

Sign-in is email and password stored on this device. A sign-in button calls `useAuth().navigateToLogin()`. Sign-out calls `useAuth().logout()`.

Gated pages live under `src/routes/_authed/` and use the existing login gate. Do not re-implement it in a page. Give those pages `ssr: false`.

Password reset stays on this device: the forgot-password page opens the reset page directly when the email matches a local account. There is no email delivery and no social sign-in.

## Server

- Server functions are public HTTP endpoints. Validate input with zod.
- Do not put secrets in `import.meta.env.VITE_*`.
- The app calls its own server through server functions. `src/routes/api/*` is for URLs something else requests.
- `/api/apps/**`, `/api/app-logs/**`, and `/ws-user-apps/**` are not app routes.
- `ssr: false` only on pages that need the signed-in user, and on the auth pages. Other pages stay server-rendered.
- Server and first client render must match: read `window`, `document`, and browser storage only in effects and handlers.

## Working Notes

- `npm run dev` runs the TanStack dev server. `npm run build` emits `dist/client` and `dist/server`. Do not commit those.
- Write JavaScript and JSX only. `src/routeTree.gen.ts` is the exception and is never hand-edited.
- Run `npm run lint` before finishing code changes.
