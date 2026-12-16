---
name: ui-conventions
description: How UI is built in MuslimHabits - colour and shape tokens, shared components, RTL-safe layout and screen patterns. Load this whenever you build or change a screen or any UI (a page, view, component, form, dialog, layout or styling, or any .tsx file under app/ or components/), even for a small class or text change.
---

# UI conventions

Before writing new UI, check what already exists in [components.md](components.md): the list of shared components and what each is for. The primitives (button, field, switch, progress bar, page header, skeleton) are in the single file `components/ui.tsx`.

## Colour and shape

Tokens are CSS variables in `styles/tokens.css`, mapped to Tailwind utilities by `@theme inline` in `app/globals.css`. Use the utilities. **Never write a literal colour**: no hex, no `rgb()`, and no Tailwind palette classes (`bg-white`, `text-gray-500`, `border-emerald-600`). The default palette still compiles, so nothing will stop you.

| Token | For |
| --- | --- |
| `canvas` | page background (and text on a `bg-danger` fill) |
| `surface` | cards, nav, dialogs, inputs |
| `surface-2` | hover, neutral chips, skeletons, progress track, inset boxes |
| `border` | borders |
| `fg` / `muted` | main text (the body default) / secondary text |
| `primary`, `primary-hover`, `primary-fg` | main action, links, active nav |
| `primary-soft`, `primary-soft-fg` | selected and done states |
| `accent-soft`, `accent-fg` | streaks only |
| `danger`, `danger-soft` | errors and destructive actions |
| `ring` | focus outline |

- Corners: `rounded-sm` / `rounded-md` (controls) / `rounded-lg` (cards), and `rounded-full` for pills and bars.
- Shadow: `shadow-card`.
- Dark mode comes from the tokens (`prefers-color-scheme`). Don't use `dark:` variants.
- A new token goes in both the light and dark blocks of `tokens.css`, then gets mapped in `globals.css`.
- The two literals in the code are deliberate: the dialog backdrop in `globals.css`, and `themeColor` in `app/layout.tsx`, which must match `--canvas`.

## Spacing and size

There are no spacing tokens: use Tailwind's scale, and match the neighbouring screens.

| Where | Classes |
| --- | --- |
| Lists of cards | `space-y-3` |
| Card / dialog / empty state padding | `p-4` / `p-5` / `p-8` |
| Between blocks on a screen | `space-y-4`, or `mt-8` / `space-y-8` for separate sections |
| Form fields / label to input | `space-y-6` / `space-y-2` |

Tab screens get their page padding and max width from `AppShell`, so views add none. Buttons, inputs and selectable options are `min-h-11` (`min-h-9` for small buttons). Arbitrary values (`w-[…]`) are only for what the scale can't express.

## RTL: logical properties only

Arabic is the same markup with `dir="rtl"`, so never use a left or right class.

| Don't | Do |
| --- | --- |
| `pl-` `pr-` `ml-` `mr-` | `ps-` `pe-` `ms-` `me-` |
| `left-` `right-` | `start-` `end-` |
| `text-left` `text-right` | `text-start` `text-end` |
| `border-l` `border-r` `rounded-l` `rounded-r` | `border-s` `border-e` `rounded-s` `rounded-e` |

- Flex and grid already follow `dir`, so don't add `flex-row-reverse`.
- Directional icons mirror with `rtl:-scale-x-100`. `ChevronStartIcon` and `ChevronEndIcon` already do; a new directional icon should do it inside `icons.tsx`.
- Text the user typed (habit titles): `dir="auto"` and `break-words`, with `min-w-0` on a flex parent.
- Email, password and timezone inputs: `dir="ltr"`.

## Text

- No literal UI strings. Use `t()` from `useI18n()` (`lib/i18n`, which also gives `fmt` and `dir`) and add the key to both `messages/en.json` and `messages/ar.json`. (The brand name in the auth layout and the `metadata` titles are still English literals.)
- Format numbers, dates and times with `fmt`, schedules with `describeSchedule`, reminders with `describeReminder`.

## Screens

- Each route is a thin Server Component `page.tsx` (static `metadata`) rendering a client component.
- The view renders a skeleton until data is ready:
  ```tsx
  const data = useAppData()
  return data ? <XContent data={data} /> : <PageSkeleton />
  ```
- `PageHeader` gives the screen its `h1` (onboarding has its own header).
- Outside the `(tabs)` group there is no `DataGate`, so the view shows `LoadError` itself (see `onboarding-view.tsx`).
- Store actions are async and report failure in their result. Disable save and submit buttons while pending, and show failures with `<p role="alert" className="text-sm text-danger">`.
- State that must not survive leaving a route (error messages, drafts, a redirect after a slow save) uses `lib/route-state.ts`: `useNotice` for messages, `useOnScreen` before a `router.push` that follows an `await`.
- Confirm destructive actions with `ConfirmDialog`.
- The `cacheComponents` rules in `CLAUDE.md` apply to every screen.

## Repeated class recipes

There is no component for these yet; copy them exactly.

- Card: `rounded-lg border border-border bg-surface p-4 shadow-card`
- Empty state: `rounded-lg border border-dashed border-border p-8 text-center text-muted`
- Section heading: `mb-3 font-medium`
- Selectable option: an `sr-only` radio or checkbox inside a `label` styled with `has-checked:border-primary has-checked:bg-primary-soft` and `has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring` (see `schedule-picker.tsx`)

Focus outlines are set globally, and so is reduced motion. Don't remove or redo them.
