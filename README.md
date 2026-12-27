# Sakina

A Quran, prayer, and hadith companion built with [TanStack Start](https://tanstack.com/start) (React 19, plain JavaScript). Quran, hadith, and prayer data come from public APIs. Accounts, bookmarks, reading progress, and tasbeeh logs are stored in the browser.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

There is no `index.html`. The document is rendered from `src/routes/__root.jsx`. Dev and build run server code through the Cloudflare Vite plugin.

## How the pieces fit

- Pages live in `src/routes/`. A route `loader` runs on the server for a document request and in the browser for a client navigation.
- Server functions in `src/lib/server-fns.js` fetch Quran, hadith, and prayer data. They do not require a signed-in caller.
- Sign-in is local. `src/lib/account.js` keeps the account and saved records in `localStorage`. `useAuth()` reads that session after hydration. Pages that show a person's data use `ssr: false`.
- Google sign-in and two-factor authentication are not part of this local app. Use email and password.
