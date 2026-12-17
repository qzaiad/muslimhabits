# Existing components

Update this list when you add, remove or repurpose a component.

## Primitives: `components/ui.tsx`

| Export | For | Watch out |
| --- | --- | --- |
| `Button` | Any button. `variant`: `primary` (default), `secondary`, `ghost`, `danger`. `size`: `md` (default), `sm` | `type` defaults to `"button"`, so pass `type="submit"` in a form. Use `className` for layout only (`w-full`, `shrink-0`) |
| `buttonClass` | A `<Link>` that should look like a button | |
| `fieldClass` | Text, email, password and time inputs | Error styling comes from `aria-invalid` |
| `TextField` | A labelled input with an optional `hint` | Pass `dir="ltr"` for email and password |
| `ProgressBar` | A thin bar, `value` 0 to 1 | Hidden from screen readers, so always show the number beside it |
| `Switch` | On/off setting in a form | `label` is the accessible name; pass a translated string |
| `PageHeader` | The screen's `h1`, with optional `subtitle` and `action` | |
| `PageSkeleton` | Placeholder while browser-only data loads | |

## App shell and loading

| Component | For |
| --- | --- |
| `AppShell` (`app-shell.tsx`) | Side nav on wide screens, bottom tabs on narrow ones. Used by the `(tabs)` layout only |
| `DataGate` (`data-gate.tsx`) | Swaps the tab screens for a retry when data can't load. Always renders its children, only hidden |
| `LoadError` (`load-error.tsx`) | The retry and sign-out panel. Used by `DataGate` and onboarding |
| `LocaleSync` (`locale-sync.tsx`) | Keeps `<html lang dir>` in step with the locale. Root layout only |

## Habits

| Component | For |
| --- | --- |
| `HabitCard` (`habit-card.tsx`) | A due habit on Today: reminder time, streak and "Mark done". A button, never a checkbox, because completions can't be undone |
| `ActiveHabitRow` (`habit-row.tsx`) | An active habit on Habits: schedule, reminder, 30-day rate, Edit and Archive |
| `ArchivedHabitRow` (`habit-row.tsx`) | An archived habit with Restore |
| `HabitForm` (`habit-form.tsx`) | The one form for Add and Edit. `onSubmit` resolves to `false` to keep the draft and show the save error. `discardOnLeave` drops unsaved changes (Edit) |
| `SchedulePicker` (`schedule-picker.tsx`) | Every day / weekdays / weekend / custom, producing an array of weekdays |
| `PresetPickCard` (`preset-card.tsx`) | A preset to pick on Add Habit |
| `PresetCheckCard` (`preset-card.tsx`) | A preset checkbox on onboarding |

## Account and settings

| Component | For |
| --- | --- |
| `AuthForm` (`auth-form.tsx`) | Sign in and sign up |
| `ForgotPasswordForm` (`forgot-password-form.tsx`) | Asks for the email and sends the reset link |
| `ResetPasswordForm` (`reset-password-form.tsx`) | Sets the new password from the reset link, or says the link failed |
| `LanguageSwitch` (`language-switch.tsx`) | English / العربية. `onSelect` is where the caller saves the choice to the profile |
| `TimezoneSelect` (`timezone-select.tsx`) | Native timezone `<select>`. Render it only in the browser |
| `ConfirmDialog` (`confirm-dialog.tsx`) | Modal confirmation on a native `<dialog>`. The confirm button is always the danger style |

## Icons: `components/icons.tsx`

`CheckIcon`, `PlusIcon`, `FlameIcon` (streaks), `ClockIcon`, `BellIcon`, `ArchiveIcon`, `RestoreIcon`, `ChevronStartIcon` (back) and `ChevronEndIcon` (forward), which both mirror in RTL, `ChevronDownIcon`, and the nav icons `TodayIcon`, `HabitsIcon`, `StatsIcon`, `SettingsIcon`.

All are decorative (`aria-hidden`) and take the current text colour. Passing `className` replaces the default `size-5`, so include a size: `className="size-4 text-muted"`.

## Local to one file

Not shared. Move one into `ui.tsx` if a second file needs it, rather than copying it.

- `Card` in `app/(tabs)/settings/settings-view.tsx`
- `StatCard` and `Stat` in `app/(tabs)/stats/stats-view.tsx`
- `Section` and `FieldError` in `components/habit-form.tsx`
- `BackToHabits` in `app/(tabs)/habits/[id]/edit/edit-habit-view.tsx`
