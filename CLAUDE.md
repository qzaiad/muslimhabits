# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Next.js version warning

This is Next.js 16 with React 19 and has breaking changes versus older Next.js. Per [AGENTS.md](AGENTS.md), read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js code. For example, the middleware file is `proxy.ts` with an exported `proxy` function, not `middleware.ts`. [next.config.ts](next.config.ts) also enables `cacheComponents` and `partialPrefetching`.

## Commands

- `npm run dev`: dev server on :3000
- `npm run build` / `npm start`: production build and serve
- `npm run lint`: ESLint (flat config, `eslint-config-next`)

There is no test runner configured.

## Setup

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY` is also accepted). [lib/supabase/env.ts](lib/supabase/env.ts) throws if they are missing.

## Architecture

The project is early-stage. [app/page.tsx](app/page.tsx) is still the create-next-app template, and the Supabase plumbing is the only real code so far. [SPECS.md](SPECS.md) is the source of truth for the product. It is a bilingual (Arabic/English, full RTL) habit tracker for Muslims, using Supabase email/password auth. Read it before building features. Key rules:

- Habits are binary per occurrence, on a weekly weekday schedule, with at most one occurrence per local day and an optional single reminder time.
- Only the current occurrence can be completed. Completions are immutable.
- Habits are archived, never deleted. Presets are templates that create user-owned habits.
- Reminders are in-app only, and there is no offline support.

### Supabase auth wiring

Three clients in `lib/supabase/`, each for a different runtime. Use the right one:

- [client.ts](lib/supabase/client.ts): `createBrowserClient`, for Client Components.
- [server.ts](lib/supabase/server.ts): async `createClient()` for Server Components, Actions and Route Handlers. Create one per request. Its `setAll` swallows errors in Server Components because the proxy refreshes the session.
- [proxy.ts](lib/supabase/proxy.ts): `updateSession`, called from the root [proxy.ts](proxy.ts) on every non-static request to refresh session cookies. It calls `auth.getClaims()` right after creating the client, and no code may run between the two.

Row Level Security, not the key, protects data, because the publishable key is public.

## Other

- Path alias: `@/*` maps to the repo root.
- Tailwind v4 is wired through Turbopack rules in `next.config.ts`, with no PostCSS config.
- [final-by-author/](final-by-author/) holds the course author's finished project, kept for reference. It is not part of the app build.
