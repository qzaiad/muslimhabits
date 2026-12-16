# MuslimHabits — v1 Product and Implementation Specification

## 1. Overview

MuslimHabits is a bilingual web-based habit tracker for Muslims.

It allows users to create recurring habits such as:

* Reading Qur’an daily
* Reading morning adhkar
* Reading evening adhkar
* Reading Surah Al-Kahf every Friday
* Fasting Monday and Thursday
* Any custom religious or personal habit

Each scheduled habit has a binary state for its current occurrence:

* Not completed
* Completed

Users authenticate using email and password. Their habits and completion records are stored privately in Supabase.

The product is intentionally scoped as a weekend project rather than a production-grade SaaS.

---

## 2. Core Product Decisions

These decisions define the v1 behavior:

1. Each habit is binary: completed or not completed.
2. A habit can have a recurring weekly schedule consisting of any combination of weekdays.
3. Each habit can have one optional reminder time.
4. A habit can have no more than one occurrence per local calendar day.
5. Users can only complete the current scheduled occurrence.
6. Users cannot complete past or future occurrences.
7. A completion cannot be undone, edited, or deleted.
8. Reminder time does not restrict when a habit can be completed.
9. Presets are templates. When selected, they create a private user-owned habit.
10. Arabic and English are supported throughout the interface.
11. Arabic uses a complete right-to-left layout.
12. Habits are archived rather than permanently deleted.

---

## 3. Goals

### Primary goals

* Let a user quickly see the habits due today.
* Let a user permanently mark a due habit as completed.
* Provide useful Islamic habit presets.
* Let users create custom recurring habits.
* Support flexible daily and weekly schedules.
* Provide in-app reminders while the application is open.
* Show simple streak and completion statistics.
* Store each user’s data securely and privately.
* Provide a complete Arabic and English experience.

### Success criteria

A new user should be able to:

1. Create an account.
2. Select one or more presets.
3. Reach the Today screen.
4. Complete a habit.
5. Create a custom habit.
6. Set a reminder on a habit.

This should require no explanation outside the interface.

---

## 4. Non-Goals

The following are explicitly outside v1:

* Social profiles
* Friends or followers
* Sharing progress
* Public habits
* Leaderboards
* Groups or communities
* Comments
* Challenges
* Habit quantities or targets
* Counting pages, minutes, rakaʿat, repetitions, or other units
* Multiple completions for one habit on the same day
* Multiple reminder times for one habit
* Raw cron expression entry
* Monthly or yearly schedules
* “Every N days” schedules
* Prayer-time-based scheduling
* Location-based prayer calculations
* Past-date completion
* Future-date completion
* Undoing completions
* Editing completion history
* Notes or journaling
* Complex charts
* Calendar heatmaps
* Badges, points, or gamification
* Native Android or iOS applications
* Offline-first support
* Email, SMS, or WhatsApp reminders
* Payments or subscriptions
* Admin-facing content management
* AI-generated recommendations
* Automatic habit suggestions
* Data sharing between users

### Deferred to v2

These were in scope in an earlier draft and were cut to keep v1 to a weekend or two. They are listed in the order they would be added back:

1. **Web push notifications** — delivery while the application is closed. This requires a service worker, VAPID credentials, a subscription table, a delivery ledger, a denormalized `next_reminder_at` kept fresh by triggers, and a cron worker with per-subscription fan-out and deduplication. It was over half the original build, and it does not work on iOS without an installed PWA. v1 ships in-app reminders instead — see 7.9.
2. **Seven-day completion rate.** Longest streak and the dedicated Stats screen were also on this list; they moved back into v1 on 2026-09-22 (see 7.10).
3. **Excluding archived periods from statistics.** Needs either an archive-period table or an `activated_on` column. v1 accepts the inaccuracy.
4. **Manual habit reordering.**
5. **Database-stored, admin-editable presets.**
6. **Mandatory email verification.**

---

## 5. Users and Data Ownership

All user-created data belongs to one authenticated account.

A user may only access:

* Their own profile
* Their own habits
* Their own completions
* Their own statistics

Users cannot access another user’s data, even by directly calling the API or changing an identifier in a URL.

Habit presets are application constants defined in code, not user data. They do not contain user activity.

When a user selects a preset, the application creates a new private habit associated with that user.

---

## 6. Core Concepts

### 6.1 Habit

A user-owned recurring item that can be completed on scheduled days.

A habit contains:

* Display title
* Optional preset slug
* Scheduled weekdays
* Optional reminder time
* Start date, the local date on which it was created
* Creation timestamp
* Archive state

### 6.2 Preset

A predefined habit template supplied by MuslimHabits.

Presets are a TypeScript constant, not a database table. They change by deploy, which is consistent with admin-facing content management being a non-goal. A habit stores the slug it came from.

Initial preset set:

| Slug             | English                | Default schedule |
| ---------------- | ---------------------- | ---------------- |
| `quran`          | Read Qur’an            | Every day        |
| `adhkar-morning` | Morning Adhkar         | Every day        |
| `adhkar-evening` | Evening Adhkar         | Every day        |
| `kahf`           | Read Surah Al-Kahf     | Friday           |
| `fast-mon-thu`   | Fast Monday & Thursday | Monday, Thursday |

Preset reminder times should be disabled by default. The user may enable and choose a time before adding the habit.

Each preset must contain:

* Stable slug
* English title
* Arabic title
* English description, where needed
* Arabic description, where needed
* Default weekdays

Slugs are permanent. Renaming or reordering presets must never change an existing habit.

### 6.3 Schedule

A schedule is a set of weekdays on which the habit occurs.

Supported interface options:

* Every day
* Weekdays
* Weekend
* Custom days

The Custom option displays seven selectable weekday buttons.

Weekdays and Weekend mean different things by locale, and the presets follow the locale rather than a single hardcoded pair:

* `en` — Weekdays is Monday to Friday; Weekend is Saturday and Sunday.
* `ar` — Weekdays is Sunday to Thursday; Weekend is Friday and Saturday.

The weekday buttons start the week on Sunday in `en` and on Saturday in `ar`. Both are shortcuts that fill the same array; the user can always adjust the result in Custom.

Internally, all of these options produce the same structure: an array of weekdays.

Example:

```json
{
  "daysOfWeek": [1, 2, 3, 4, 5]
}
```

One weekday convention is used across the entire application. It matches both JavaScript `getDay()` and Postgres `extract(dow)`, so no translation layer exists anywhere:

* 0: Sunday
* 1: Monday
* 2: Tuesday
* 3: Wednesday
* 4: Thursday
* 5: Friday
* 6: Saturday

At least one weekday must be selected.

The UI must not expose raw cron syntax.

### 6.4 Occurrence

An occurrence is one scheduled instance of a habit on a local calendar date.

A habit has no more than one occurrence per date.

Occurrences do not need to be stored in the database. They are calculated using:

* Habit schedule
* Habit start date
* Habit archive date
* User timezone
* Completion records

### 6.5 Completion

A completion is an immutable record showing that a habit was completed for a specific local date.

A completion can only be created when:

* The user owns the habit.
* The habit is active.
* The current local weekday is included in the habit’s schedule.
* The current local date is on or after the habit’s start date.
* No completion already exists for that habit and date.

Once created, a completion cannot be updated or deleted.

### 6.6 Reminder

A reminder belongs to a habit and consists of:

* One local time, such as `07:30`, or none at all
* The habit’s existing scheduled weekdays

A habit has a reminder when its reminder time is set; there is no separate enabled flag.

In v1 a reminder does three things: it orders the Today list, it appears on the habit card, and it fires a browser notification while the application is open. It cannot reach a user whose browser is closed — see 7.9.

Reminder time is not a deadline.

For example, a habit with a reminder at 8:00 PM may still be completed at 9:00 AM or 11:30 PM on the same scheduled day.

---

## 7. Feature Behavior

## 7.1 Authentication

Supported authentication methods:

* Email and password registration
* Email and password login
* Logout
* Password reset using Supabase’s standard email flow

Not supported:

* Google login
* Apple login
* Magic links
* Phone login

Email verification is not required in v1. Password reset already proves ownership of the address when it matters, and requiring verification puts a step outside the interface between sign-up and the Today screen.

A profile row is created by a trigger on `auth.users` insert. It takes the timezone and language that sign-up sends, falling back to `UTC` and `en`. The client never creates it.

Unauthenticated users may only access authentication pages.

Authenticated users who have not completed onboarding are redirected to onboarding.

---

## 7.2 Onboarding

Onboarding is a single screen with three sections and one Continue button. It is not a multi-step wizard: there is no per-step routing, no back navigation, and no partial save.

### Language

Options:

* English
* العربية

Changing the language immediately changes interface direction and translations.

### Timezone

The application detects the browser’s IANA timezone.

Example:

```text
Asia/Riyadh
```

The detected timezone is selected by default.

The user may change it from a native `<select>` populated by `Intl.supportedValuesOf('timeZone')`, which gives type-to-search for free and needs no custom combobox.

The timezone must be saved to the profile. Habit scheduling must not depend solely on the browser’s current timezone.

### Select habits

Display the preset habits as selectable cards.

Each card shows:

* Localized title
* Short localized description, if applicable
* Default schedule

The user may:

* Select one or more presets
* Continue without selecting a preset

Continue creates the selected habits, saves the locale and timezone, sets `onboarding_completed`, and lands on Today.

Reminders are not configurable during onboarding — the cards are checkboxes only. Notification permission is therefore never requested here.

---

## 7.3 Today Screen

The Today screen is the main application screen.

It displays:

* Current localized date
* Number completed today
* Number due today
* Habits scheduled for the current local date
* Add Habit action

Habits should be ordered by:

1. Reminder time, earliest first
2. Habits without reminder times
3. Creation timestamp, oldest first, as the final tiebreak

Ordering is fully automatic. There is no manual reordering in v1.

Each habit card shows:

* Habit title
* Reminder time, when enabled
* Current streak
* Completion state

Incomplete habits display a clear action such as:

* Mark done
* تم الإنجاز

A checkbox should not be used because checkboxes visually imply that the state can be reversed.

After successful completion:

* The card changes to a completed state.
* The completion action becomes disabled.
* The completed timestamp may be shown.
* The dashboard counts update immediately.
* Other open sessions pick the state up on their next refetch.

Today refetches when the window regains focus. That is the whole cross-session synchronization mechanism — no realtime subscription, no polling. Switching to another tab and back is enough to see a completion made elsewhere.

There is no undo action.

### Empty states

If the user has no active habits:

> You have not added any habits yet.

Show an Add Habit action.

If the user has habits but none are scheduled today:

> No habits are scheduled for today.

The user may still navigate to Habits or Settings.

---

## 7.4 Completing a Habit

The frontend calls one database function:

```text
complete_habit(habit_id)
```

The frontend must not directly insert completion rows.

The database function must:

1. Read the authenticated user ID.
2. Verify that the habit belongs to that user.
3. Verify that the habit is not archived.
4. Load the user’s timezone from the profile.
5. Calculate the user’s current local date and weekday.
6. Verify that the habit is scheduled today.
7. Verify that today is on or after the habit’s start date.
8. Insert the completion if one does not already exist.
9. Return the resulting completion.

Steps 4 and 5 are the reason this function exists. `(now() at time zone tz)::date` is the only authority on what "today" means; the browser clock never is.

Idempotence comes from the unique constraint, not from a prior read: step 8 is an insert with `on conflict (habit_id, occurrence_date) do nothing`, which is safe under genuinely concurrent requests where a read-then-write would not be.

The function must be idempotent.

Repeated requests caused by double-clicking, retries, or slow network conditions must not create duplicate records.

Possible error results:

* Habit not found
* Habit does not belong to user
* Habit is archived
* Habit is not scheduled today
* Date precedes the habit’s start date
* Completion already exists

The UI should treat “completion already exists” as a successful completed state.

---

## 7.5 Adding a Habit

The Add Habit screen has two sections:

### Presets

Displays all presets.

Selecting a preset opens the habit form with:

* The preset title in the user’s current locale, copied into the title field
* Default weekdays
* No reminder

The user may modify the title, schedule, and reminder before saving.

The title is stored as a plain string at this point. A preset habit is not a live reference to its preset — see 7.6.

### Custom Habit

The custom habit form contains:

* Habit title
* Repeat schedule
* Reminder toggle
* Reminder time, visible when enabled

Validation:

* Title is required.
* Whitespace-only titles are invalid.
* Title is trimmed before saving.
* Maximum title length: 80 characters.
* At least one weekday is required.
* Reminder time is required when the reminder toggle is on.

Each of these is also a database `check` constraint, not client-side validation alone, because clients write habit rows directly.

Duplicate titles are allowed, as is adding the same preset more than once.

A habit created on a scheduled day appears on Today immediately.

A habit created on a non-scheduled day first appears on its next scheduled day.

---

## 7.6 Editing a Habit

Users may edit:

* Title
* Scheduled weekdays
* Reminder enabled state
* Reminder time

Changes apply immediately.

Existing completion records are not changed.

Examples:

* If today is removed from an incomplete habit’s schedule, it disappears from Today.
* If a habit was already completed today and its schedule is changed, its completion remains in history.
* If today remains scheduled, the completed state remains visible.
* Changing the reminder time reschedules today’s in-app reminder if it has not fired yet.

Editing a preset-derived habit does not modify the preset.

Habit titles are stored, never resolved. A preset habit's title is copied from the preset at creation in whichever locale was active, and switching the interface language afterwards does not retranslate it. This costs a user who onboards in English and later switches to Arabic an English title on their preset habits; they can edit it. The alternative — resolving titles through the preset at render time — reintroduces a null-title case, a lookup on every card, and a stale-slug failure mode, which is not worth it at five presets.

---

## 7.7 Archiving a Habit

Users may archive a habit from the Habits screen or edit screen.

Archiving:

* Removes the habit from Today.
* Stops future reminders.
* Excludes it from active habit totals.
* Preserves all completion history.
* Preserves historical streak and completion calculations.

The user should be shown a confirmation dialog before archiving.

Example:

> Archive this habit? Its previous completion history will be kept.

Archived habits appear in a separate Archived section.

Users may restore an archived habit. Restoring makes it active immediately using its existing schedule.

Archiving sets `archived_at`; restoring clears it. The span between the two is not recorded, so a habit that was archived for part of the last thirty days shows a lower completion rate after being restored. This is a known and accepted inaccuracy in v1 — recording archive spans properly is deferred.

Permanent deletion is not included in v1.

---

## 7.8 Habits Screen

The Habits screen displays:

### Active habits

Each row shows:

* Title
* Schedule summary
* Reminder summary
* Thirty-day completion rate
* Edit action
* Archive action

Schedule examples:

* Every day
* Fridays
* Monday, Wednesday, and Saturday

### Archived habits

Collapsed by default.

Each archived habit displays:

* Title
* Archived date
* Restore action

---

## 7.9 Reminders and Notifications

v1 has no server-side push. There is no service worker, no VAPID key pair, no stored subscription, and no scheduled worker. A reminder fires only while the application is open in a browser tab.

This is a genuine limitation and the interface must be honest about it. A reminder is a nudge for someone who keeps the app open in a tab, not an alert that will reach a closed browser or a phone in a pocket. Copy that implies otherwise is a bug.

### Permission flow

The application must not request notification permission immediately after page load.

Permission is requested only when the user:

1. Saves a habit with a reminder time, or
2. Uses an explicit Enable Notifications action in Settings.

Possible permission states:

* Not requested
* Granted
* Denied
* Unsupported

If permission is denied:

* The application must not repeatedly trigger the browser permission request.
* Settings should explain that permission must be changed from browser settings.
* The habit reminder remains configured and visible, but the UI must show that notifications are blocked.

### Notification behavior

Reminders are scheduled in the page, with `setTimeout` and `new Notification()`. No service worker is involved.

The client builds its timer set on load, and rebuilds it whenever habits change or the window regains focus. A timer is created for every habit that is due today, is not yet completed, and whose reminder time is still in the future. When a timer fires, the client re-checks that the habit is still incomplete before showing anything.

Rules:

* At most one notification per habit per local date.
* A reminder time that has already passed when the page loads fires nothing. There is no catch-up.
* A habit completed before its timer fires is skipped.
* Editing a reminder time reschedules it; archiving a habit cancels it.
* Timers are cleared on sign out.
* Fired reminders are recorded in `localStorage` keyed by habit and local date, so several open tabs do not each show the same notification.
* Clicking the notification focuses the Today screen.
* The notification title and body use the user’s selected language.

Example English notification:

```text
Morning Adhkar
Your habit is ready for today.
```

Example Arabic notification:

```text
أذكار الصباح
حان وقت عادتك لهذا اليوم.
```

There is no notification inbox or notification history screen.

### Delivery limitations

Reminders are best-effort. Delivery may be affected by:

* The application not being open at the reminder time, which is the common case
* The tab being discarded or throttled by the browser
* Operating-system notification settings
* Revoked permission
* Browser support

The interface must not promise guaranteed delivery. Where a reminder time is set, the UI should make clear that it fires only while MuslimHabits is open.

---

## 7.10 Statistics

Statistics appear on the screens where they are already relevant, plus a dedicated Stats screen:

* **Today** — completed and due counts for the day, and the current streak on each habit card.
* **Habits** — the thirty-day completion rate on each active habit row.
* **Stats** (`/stats`) — the current streak and the longest streak for each habit, active habits first and archived habits beneath them.

That is the whole set: current streak, longest streak, and a thirty-day completion rate. Seven-day rates and cross-habit aggregates are deferred. Longest streak walks the habit’s entire history; the application already loads every completion (§13 sizes v1 at dozens of habits), so this needs no new query.

No charts are required.

A compact progress bar may be used for completion rate, but a numeric percentage must also be displayed.

### Completion-rate calculation

For a selected period:

```text
completed scheduled occurrences
÷
elapsed scheduled occurrences
```

The period is the last 30 local days: today and the 29 preceding dates.

Rules:

* Dates before the habit’s start date are excluded.
* Dates after the habit was archived are excluded.
* Unscheduled dates are excluded.
* The current day is excluded while the habit remains incomplete.
* If the current scheduled habit is completed, today is included.
* A period with zero elapsed scheduled occurrences displays `—`, not `0%`.
* Days during which the habit sat archived and was later restored are **not** excluded. See 7.7.

### Current streak

A streak counts consecutive scheduled occurrences completed without missing an elapsed occurrence.

Rules:

* Unscheduled days do not break a streak.
* Today does not break a streak until the local date ends.
* A missed scheduled day resets the current streak.
* A habit scheduled only on Fridays can build a weekly streak.
* A newly created habit begins with a streak of zero until its first completion.

Example:

A habit scheduled Monday, Wednesday, and Friday was completed Monday and Wednesday. On Friday morning, its current streak remains 2. If Friday ends without completion, the streak becomes 0.

Missed occurrences are calculated from the schedule; they do not require stored “missed” records.

### Longest streak

The longest run of consecutive scheduled occurrences ever completed, from the habit’s `start_date` to today, or to its archive date if it is archived.

Rules:

* The same rules as the current streak apply: unscheduled days do not break a run, and today does not break one until the local date ends.
* The longest streak is never smaller than the current streak.
* A habit with no completions has a longest streak of zero.
* Days during which the habit sat archived and was later restored count as misses, as they do in the completion rate. See 7.7.

---

## 7.11 Language and RTL Behavior

Supported locales:

* `en`
* `ar`

The selected locale is stored in the user profile, and mirrored to `localStorage` so the authentication screens — which render before a profile is readable — are translated too. Routes are not locale-prefixed.

Translations are one flat JSON file per locale. No internationalization routing library is used.

Layout uses Tailwind logical properties (`ps-`, `pe-`, `ms-`, `me-`, `text-start`) rather than left/right equivalents, from the first line of CSS onward. This is what makes RTL nearly free instead of a second pass over every screen.

Arabic mode must include:

* `dir="rtl"` at the application root
* RTL navigation
* RTL form alignment
* Mirrored directional icons
* Correct placement of back buttons and chevrons
* Arabic translations for every system-controlled string
* Localized dates
* Localized time formatting

English mode uses left-to-right layout.

Preset titles and descriptions are translated **in the preset picker**, which reads them live from the constant.

Once a habit exists, its title is a stored string and is displayed exactly as it was saved, in both language modes. This applies to custom habits and preset-derived habits alike — see 7.6.

Language can be changed at any time from Settings.

---

## 8. Screens and Routes

Recommended route structure:

```text
/auth/sign-in
/auth/sign-up
/auth/forgot-password
/auth/reset-password

/onboarding

/today
/habits
/habits/new
/habits/:id/edit
/stats
/settings
```

### Main navigation

Authenticated application navigation contains:

* Today
* Habits
* Stats
* Settings

On narrow screens, use a bottom navigation bar.

On wider screens, a sidebar or top navigation may be used.

The application should be responsive but does not need native-app-style gestures or installation prompts.

### Settings

Settings contains exactly:

* Language
* Timezone
* Notification permission state, with an Enable Notifications action
* Sign out

There is no onboarding reset in v1.

---

## 9. Primary User Flows

## 9.1 New user flow

1. User opens MuslimHabits.
2. User selects Sign Up.
3. User enters email and password.
4. Account is created.
5. User selects English or Arabic.
6. Application detects timezone.
7. User confirms or changes timezone.
8. User selects presets or skips.
9. Preset habits are created.
10. User reaches Today.

## 9.2 Complete a habit

1. User opens Today.
2. Application loads habits scheduled for the current local date.
3. User presses Mark done.
4. Frontend calls `complete_habit`.
5. Database validates the request.
6. Completion is inserted.
7. Habit card changes to completed.
8. Streak and statistics refresh.

## 9.3 Add a preset

1. User opens Add Habit.
2. User selects Presets.
3. User chooses Surah Al-Kahf.
4. Form opens with Friday selected.
5. User optionally enables a reminder.
6. User saves.
7. A private habit is created.

## 9.4 Add a custom habit

1. User opens Add Habit.
2. User selects Custom Habit.
3. User enters a title.
4. User selects weekdays.
5. User optionally chooses a reminder time.
6. User saves.
7. Habit appears on Today when applicable.

## 9.5 Enable notifications

1. User sets a reminder time on a habit and saves.
2. Application explains that browser permission is required, and that reminders fire only while MuslimHabits is open.
3. User selects Allow Notifications.
4. Browser permission prompt appears.
5. If granted, the client schedules today’s remaining reminders.
6. If denied, the application displays blocked status without repeatedly prompting. The reminder time stays saved.

## 9.6 Change language

1. User opens Settings.
2. User selects Arabic.
3. Locale is saved.
4. Interface immediately changes to Arabic and RTL.
5. System strings and the preset picker use Arabic.
6. Titles of habits the user already created remain exactly as they were saved.

---

## 10. Data Model

## 10.1 `profiles`

```sql
profiles
--------
user_id uuid primary key references auth.users(id) on delete cascade
locale text not null default 'en'
timezone text not null default 'UTC'
onboarding_completed boolean not null default false
created_at timestamptz not null default now()
updated_at timestamptz not null default now()
```

Constraints:

* `locale` must be `en` or `ar`.
* `timezone` must contain a valid IANA timezone identifier, validated against `pg_timezone_names`.

The row is inserted by a trigger on `auth.users`, so it always exists before the first authenticated request. The trigger takes `timezone` and `locale` from the sign-up metadata, falling back to `UTC` and `en` when they are missing or invalid; onboarding overwrites them.

---

## 10.2 Presets

No table. Presets are a TypeScript constant, shaped:

```ts
type Preset = {
  slug: string           // permanent; stored on habits created from it
  titleEn: string
  titleAr: string
  descriptionEn?: string
  descriptionAr?: string
  daysOfWeek: number[]   // 0–6
}
```

Nothing about a preset is user data, so there is no RLS policy to write, no seed migration to keep in sync with the code, and no is-active state to reconcile against habits already created from a preset.

---

## 10.3 `user_habits`

```sql
user_habits
-----------
id uuid primary key default gen_random_uuid()
user_id uuid not null references auth.users(id) on delete cascade
preset_slug text                        -- null for custom habits
title text not null
days_of_week smallint[] not null
reminder_time time                      -- null means no reminder
start_date date not null                -- local date at creation
created_at timestamptz not null default now()
updated_at timestamptz not null default now()
archived_at timestamptz                 -- null means active
```

Title behavior:

* `title` is always present. There is no null case and no join to resolve a display name.
* A preset habit’s title is copied from the preset in the active locale at creation, then owned by the habit.
* `preset_slug` is retained for provenance only. It never affects rendering.

Constraints:

```sql
check (char_length(btrim(title)) between 1 and 80)
check (array_length(days_of_week, 1) between 1 and 7)
check (days_of_week <@ array[0,1,2,3,4,5,6]::smallint[])
```

`start_date` is set by a `before insert` trigger to `(now() at time zone <profile timezone>)::date` and never changes. It is what anchors statistics to a fixed date, so a user who relocates does not retroactively gain or lose occurrences. Deriving the same value from `created_at` and the *current* timezone would shift history on every move.

Three columns from the earlier draft are gone: `reminder_enabled` (a null `reminder_time` says the same thing), `next_reminder_at` (nothing computes it without a push worker), and `display_order` (nothing sets it without manual reordering).

---

## 10.4 `habit_completions`

```sql
habit_completions
-----------------
id uuid primary key default gen_random_uuid()
user_id uuid not null references auth.users(id) on delete cascade
habit_id uuid not null references user_habits(id)
occurrence_date date not null
completed_at timestamptz not null default now()
timezone_at_completion text not null
```

Unique constraint:

```sql
unique (habit_id, occurrence_date)
```

Completion rows are immutable. Deleting the account removes them. `habit_id` has no cascade, so a habit with completions cannot be deleted on its own.

The `occurrence_date` is the user’s local date at completion time, not the database server’s UTC date.

---

That is the entire schema: three tables. `push_subscriptions` and `notification_deliveries` belong to the deferred push work and are not created in v1.

---

## 11. Access Rules and RLS

Row Level Security must be enabled for every user-data table.

### Profiles

Users may:

* Read their own profile
* Update their own profile

Users may not read or update another profile.

### User habits

Users may:

* Read their own habits
* Create habits under their own user ID
* Update their own habits
* Archive and restore their own habits

Users may not access another user’s habits.

Hard deletion should be denied to normal clients.

### Habit completions

Users may:

* Read their own completions

Users may not directly:

* Insert completions
* Update completions
* Delete completions

Insertion occurs exclusively through `complete_habit`, which is `security definer` and therefore the only code path holding write access.

---

## 12. Reminder Architecture

Entirely client-side. There is no server component.

1. The client loads today’s habits.
2. For each habit that is due today, has a reminder time, is incomplete, and whose reminder time is still ahead, it sets a timer.
3. When a timer fires, the client re-checks completion state, checks the `localStorage` dedup key for that habit and local date, and shows one notification.
4. The timer set is rebuilt on load, on window focus, and whenever habits change.

Nothing is persisted server-side about reminders beyond `reminder_time` itself. There is no delivery ledger, no subscription, and no state to reconcile — a reminder that did not fire simply did not fire.

The v2 push design is the one this replaced: a server-computed `next_reminder_at`, a cron worker on a one-to-five-minute cadence, per-subscription fan-out, a delivery table for deduplication, and VAPID credentials held server-side only. If it is built, the frontend must never contain private VAPID keys or service-role credentials.

---

## 13. Technical Constraints

Recommended stack:

* Next.js
* React
* TypeScript
* Tailwind CSS
* Supabase Auth
* Supabase PostgreSQL
* Supabase Row Level Security
* Supabase database functions
* One flat JSON translation file per locale, no internationalization routing library

Visual design tokens — colors, type, spacing — live in `styles/tokens.css`. Components reference the CSS variables rather than literal values.

### Date and timezone rules

* Store timestamps in UTC.
* Store the user’s timezone as an IANA timezone.
* Calculate scheduled dates using the saved profile timezone.
* Do not assume the server timezone.
* Do not calculate completion eligibility using only the browser clock.
* Store the local `occurrence_date` on completion.
* Store `timezone_at_completion` for auditability.
* Store `start_date` once, at creation, and never recompute it.
* A timezone change affects future eligibility and reminders.
* Existing completion dates and start dates must not be rewritten after a timezone change.

### Schedule calculations

Schedule and streak logic should exist in one shared, tested module rather than being duplicated across screens.

Server-side validation remains authoritative.

Frontend calculations are only for display and optimistic UI.

### Occurrence storage

Do not create rows for every future habit occurrence.

Only actual completions are stored.

Due, missed, and scheduled occurrences are calculated from the habit schedule.

### Performance expectations

The v1 system should comfortably support:

* Dozens of habits per user
* Several years of completion history

No additional caching layer is required.

---

## 14. Edge Cases

### Double completion request

Two requests arrive simultaneously.

Expected behavior:

* One completion row is created.
* The other request returns the existing completion or an idempotent success.
* No duplicate row exists.

### Completion near midnight

The server determines the user’s local date using the saved timezone at the time the completion is processed.

The browser’s displayed date is not authoritative.

### Habit not scheduled today

The completion function rejects the request.

The frontend refreshes the Today list.

### Habit archived in another session

If a user attempts to complete a habit that was archived elsewhere, the server rejects the request and the frontend removes it from Today.

### Reminder fires after completion

The client re-checks completion state when the timer fires, not when it is scheduled. A habit completed in the meantime shows no notification.

### Reminder time passes while the application is closed

Nothing fires, then or later. Opening the app afterwards does not produce a catch-up notification, and the habit is still completable for the rest of the local day.

### Notification permission denied

The habit remains valid.

The reminder configuration remains visible.

The UI displays that notifications are blocked and that they must be re-enabled from browser settings.

### Two tabs open at the reminder time

The `localStorage` key for that habit and local date means only the first tab to reach the timer shows a notification.

### User has two browsers

Both may show the reminder — `localStorage` is per browser profile, and there is no server-side ledger to coordinate them. Accepted.

Completing the habit in one browser reaches the other on its next focus refetch.

### Timezone changed

Future eligibility and reminder scheduling use the new timezone immediately.

Existing completions retain their original occurrence date and recorded timezone, and existing habits retain their original `start_date`.

A user who moves far enough west can see the same local date twice; the unique constraint still permits only one completion per habit per date. A user who moves east can skip a scheduled date entirely, which breaks a streak. Neither is worth special handling in v1.

### Habit added after its reminder time

The habit may still be completed today if today is scheduled.

No notification fires for that date, since only future reminder times are scheduled.

The first notification occurs on the next scheduled date the app is open.

### Habit schedule edited after completion

The existing completion remains immutable.

Future due dates use the new schedule.

### Current day is incomplete

The current day does not count as missed until the user’s local day has ended.

### No scheduled occurrences in stats period

Display `—` rather than `0%`.

---

## 15. Acceptance Criteria

## Authentication

* A user can register using email and password.
* A user can sign in and sign out.
* A user can reset a forgotten password.
* An unauthenticated user cannot access authenticated routes.
* One user cannot read another user’s data.

## Onboarding

* A new user selects English or Arabic.
* The application saves the selected locale.
* The application detects and saves an IANA timezone.
* A user may select presets or skip.
* Selected presets create private habits.
* Completed onboarding is not shown again.

## Habits

* A user can create a custom habit.
* A user can add a preset habit.
* A habit requires a non-empty title after trimming.
* A habit requires at least one scheduled weekday.
* Both are rejected by the database, not only by the form.
* A user can edit a habit.
* A user can archive and restore a habit.
* Archived habits do not appear on Today.
* Archived habits do not generate reminders.
* Previous completion history remains after archiving.

## Today

* Today displays only habits scheduled for the user’s current local weekday.
* A due habit can be marked completed.
* A completed habit cannot be completed twice.
* A completion cannot be undone.
* A habit cannot be completed for a past date.
* A habit cannot be completed for a future date.
* A habit not scheduled today cannot be completed.
* The completed state persists after refresh.
* A completion made in one session appears in another after that session regains focus.
* Two simultaneous completion requests produce exactly one row.

## Statistics

* Current streak is calculated using scheduled occurrences.
* Unscheduled days do not break a streak.
* A missed elapsed occurrence resets the current streak.
* Current streak is shown on each Today card.
* Thirty-day completion rate is shown on each active Habits row.
* Current and longest streak are shown for each habit on the Stats screen.
* Longest streak is never smaller than current streak.
* Dates before `start_date` are excluded.
* The current incomplete day is excluded until it ends.
* A period with no elapsed occurrences shows `—`.
* Completion history survives archiving and is visible again after restore.

## Notifications

* Notification permission is requested only after a user action, never on page load.
* An incomplete habit produces at most one notification per local date, across open tabs.
* A habit completed before its reminder time produces no notification.
* A reminder time already past when the application opens produces no notification.
* Clicking a notification focuses Today.
* Denied permission is represented clearly in Settings, and the reminder time stays saved.
* The application does not repeatedly prompt after denial.
* Changing a reminder time, schedule, or archive state reschedules or cancels the timer.
* The interface states that reminders fire only while the application is open.

## Localization

* Every system-controlled screen is available in English and Arabic.
* Arabic mode uses RTL layout.
* Navigation direction and directional icons are mirrored.
* The preset picker changes with the selected locale.
* Saved habit titles remain exactly as entered, in both locales.
* Dates and times are localized.

## Security

* RLS is enabled on all user-data tables.
* Direct client inserts into `habit_completions` are denied.
* Completion creation occurs through the database function.
* Direct completion updates and deletes are denied.
* The service-role key is never exposed to the browser, and `.env` is not committed.

---

## 16. Suggested Test Cases

At minimum, automated tests should cover:

1. Daily habit is due every day.
2. Friday-only habit is due only on Friday.
3. Selected-weekday habit ignores unscheduled days.
4. User cannot complete an unscheduled habit.
5. User cannot complete the same habit twice.
6. Two concurrent `complete_habit` calls produce one row and two successes.
7. Completion date is calculated using the profile timezone, not the server’s.
8. Current incomplete day does not break a streak.
9. Missed scheduled day resets a streak.
10. Unscheduled days do not reset a streak.
11. `start_date` excludes earlier scheduled dates from statistics.
12. Archived habit stops generating future occurrences.
13. Reminder is skipped when the habit is already complete.
14. A reminder time in the past schedules no timer.
15. Weekdays and Weekend produce different arrays under `en` and `ar`.
16. Arabic locale changes document direction to RTL.
17. One user cannot query another user’s habit or completion.
18. A direct client insert into `habit_completions` is rejected.

---

## 17. Decisions and Open Items

### Settled

The questions this document previously left open are now decided, and the decisions are written into the sections above rather than kept here as options:

| Question | Decision | Where |
| -------- | -------- | ----- |
| Email verification before access | Not required in v1 | 7.1 |
| What anchors a habit's history to a date | A `start_date` column, written once from the profile timezone | 10.3 |
| Restored habits and archived periods | Archived spans are not recorded; the thirty-day rate dips. Accepted | 7.7 |
| Reminders across browsers | No server push, so no fan-out. Timers are per browser | 7.9, 12 |
| Manual habit reordering | Not in v1. Ordering is automatic | 7.3 |
| Cross-session synchronization | Refetch on window focus | 7.3 |
| Weekday and Weekend semantics | Locale-dependent | 6.3 |
| Preset storage | A TypeScript constant, not a table | 6.2, 10.2 |
| Preset habit titles | Copied at creation, never retranslated | 7.6 |
| Stats screen and longest streak | In v1 at `/stats`, a fourth navigation item (moved from v2, 2026-09-22) | 4, 7.10, 8 |

### Open

1. **Arabic wording.** Preset titles, descriptions, and notification copy are not yet written. These will be drafted for review rather than guessed at — the terminology is religious and getting it slightly wrong is worse than shipping late.
2. **The prayers.** `README.md` advertises the five daily prayers as trackable habits; they are deliberately not in the preset set. Five cards a day crowds the Today screen, and tracking them properly implies prayer times, which are a stated non-goal. Monday and Thursday fasting is included instead. Both are one-line changes to the preset constant if this is wrong.
