# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Next.js version warning

This is Next.js 16 with React 19 and has breaking changes versus older Next.js. Per [AGENTS.md](AGENTS.md), read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. For example, the middleware file is `proxy.ts` with an exported `proxy` function, not `middleware.ts`. [next.config.ts](next.config.ts) also enables `cacheComponents` and `partialPrefetching`.

## Commands

- `npm run dev`: dev server on :3000
- `npm run build` / `npm start`: production build and serve
- `npm run lint`: ESLint (flat config, `eslint-config-next`)
- `npm test`: `node --test` over `lib/**/*.test.ts` (schedule/stats logic, row mapping, and the data layer against a fake client). No test framework and no UI tests.
- `sh supabase/tests/run.sh` (on the host, needs Docker): applies the migrations to a throwaway Postgres and tests RLS, the triggers and the database functions. Run it after any migration.

The host has Node 18, so run all of these inside the container, e.g. `docker compose exec -T web npm test`. See [docs/docker.md](docs/docker.md).

## Setup

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted). [lib/supabase/env.ts](lib/supabase/env.ts) throws if they are missing.

## Architecture

[SPECS.md](SPECS.md) is the source of truth for the product. It is a bilingual (Arabic/English, full RTL) habit tracker for Muslims, using Supabase email/password auth. Read it before building features. Key rules:

- Habits are binary per occurrence, on a weekly weekday schedule, with at most one occurrence per local day and an optional single reminder time.
- Only the current occurrence can be completed. Completions are immutable.
- Habits are archived, never deleted. Presets are templates that create user-owned habits.
- Reminders are in-app only, and there is no offline support.

### Current state

Email/password auth and all data run on Supabase. Not built yet: password reset, the redirect to `/onboarding` (the screen exists and is reachable by URL), reminder timers and the permission-on-save prompt. `/` redirects to `/today`.

- [supabase/migrations/](supabase/migrations/) is the schema: three tables, RLS, the server-owned habit columns (set by triggers), and the functions `complete_habit`, `finish_onboarding` (all of onboarding in one transaction) and `server_now`. After changing it, regenerate [database.types.ts](lib/supabase/database.types.ts) with the Supabase MCP server.
- [lib/habits/schedule.ts](lib/habits/schedule.ts) is a **pure module with no imports**: the single source for weekday, streak and 30-day-rate logic (SPECS §7.10, §13). Keep it import-free so `node --test` can run it, and change it only together with [schedule.test.ts](lib/habits/schedule.test.ts). Weekdays are 0–6 with 0 = Sunday, dates are `YYYY-MM-DD` strings, and an incomplete "today" never breaks a streak. Editing a habit's weekdays records the old ones in `earlierSchedules`, so each past date is judged under the schedule that applied then (SPECS §14). The database trigger writes that history; `withScheduleChange` is the same rule in TypeScript and no app code calls it.
- [lib/store/habit-store.ts](lib/store/habit-store.ts) is the data layer: a module-level external store over the browser Supabase client, read with `useSyncExternalStore` (no provider). It refetches on window focus, asking only for completions newer than those it has. "Today" comes from the server's clock (`server_now`), so don't use `new Date()` for it. Actions are async and report failure in their result. Completions are written only through `complete_habit`. [lib/habits/rows.ts](lib/habits/rows.ts) maps database rows to app types (type imports only, so it is testable).
- The `profiles` row is created by a database trigger, from the timezone and locale sent as sign-up metadata. Never insert one from the client.
- Sign in, sign out and a change of user all end in a full page load, which drops the store and the pages Next keeps mounted.
- For state that must not survive leaving a route (error messages, drafts, a redirect after a slow save), use the hooks in [lib/route-state.ts](lib/route-state.ts).
- Each route is a thin Server Component `page.tsx` (static `metadata`) rendering a client component. The `(tabs)` route group adds the nav shell; `/onboarding` and `/auth/*` sit outside it.

Rules that come from `cacheComponents` and are easy to break:

- Anything that reads the clock, `localStorage` or the browser timezone must go through `useSyncExternalStore` with a `null` server snapshot and show a skeleton until it is non-null. `new Date()` during render fails prerender.
- `usePathname`/`useParams` suspend on `/habits/[id]/edit`, so keep them in a `<Suspense>` leaf.
- Routes stay mounted but hidden (`<Activity>`), so reset forms in submit handlers and never rely on remounting. Layout components must keep rendering `children` (see [data-gate.tsx](components/data-gate.tsx)), or Next errors that a segment was dropped.

### i18n

English and Arabic via flat keys in [messages/](messages/), typed so `ar.json` must contain every `en.json` key. Use `useI18n()` from [lib/i18n](lib/i18n/index.ts) (`t`, `fmt`, `dir`). Use logical Tailwind properties only (`ps-/pe-/ms-/me-/start-/text-start`), and `rtl:-scale-x-100` on directional icons. The locale is saved in `profiles.locale` and mirrored to `localStorage['mh.locale']`, and an inline script in [app/layout.tsx](app/layout.tsx) sets `lang`/`dir` before paint. Routes are not locale-prefixed. **The Arabic strings are a draft that needs native review** (SPECS §17). Habit titles are stored strings and are never retranslated.

### Supabase auth wiring

Three clients in `lib/supabase/`, each for a different runtime. Use the right one:

- [client.ts](lib/supabase/client.ts): `createBrowserClient`, for Client Components.
- [server.ts](lib/supabase/server.ts): async `createClient()` for Server Components, Actions and Route Handlers. Create one per request. Its `setAll` swallows errors in Server Components because the proxy refreshes the session.
- [proxy.ts](lib/supabase/proxy.ts): `updateSession`, called from the root [proxy.ts](proxy.ts) on every non-static request to refresh session cookies and redirect signed-out visitors to `/auth/sign-in` (only the `/auth/sign-in` and `/auth/sign-up` pages are public). It calls `auth.getClaims()` right after creating the client, and no code may run between the two.

Row Level Security, not the key or the proxy redirect, protects data, because the publishable key is public.

## Other

- Path alias: `@/*` maps to the repo root.
- Tailwind v4 is wired through Turbopack rules in `next.config.ts`, with no PostCSS config.
- [final-by-author/](final-by-author/) holds the course author's finished project, kept for reference. It is not part of the app build, and it is excluded from `tsconfig.json` and the ESLint ignores. Do not remove those excludes, since its `@/` imports collide with this repo's alias.
