# Scope: A ToDo App which is aimed at fast and customizable task management.

## Features

- Create, edit, and delete tasks, simple and ideally just by typing inside of the list
- Schedule tasks on a calendar and with optional time setting via analogue clock interface
- Set reminders for tasks with notifications, and set reminders for tasks with specific locations
- The app must therefore run in the background and be extremely lightweight, with minimal battery usage
- The app must be able to handle recurring tasks, even with complex patterns, such as every second day, independent of the day of the week.

### Product focus: two jobs, user-defined lists

The two guiding examples are the acceptance lens for new work:

- **Shopping** is place-led. The useful reminder is by place: notify when
  entering or being near the store. A shopping list that only carries a due
  date has missed the point.
- **Medicine** is recurrence-led. The useful behaviour is "every second day"
  regardless of weekday, and the interval stands on its own: it must work
  without any reminder. Reminders are a separate, explicit opt-in per task.

These are usage patterns, not list types. List names, emoji and colours are
user-defined and freely changeable; behaviour must never be inferred from a
list's name. A list may hold both kinds of task, and the same list may be
renamed at any time.

Generic task parity is secondary to these two loops. Keep the two behaviours
independent: recurrence must not create or require a reminder, and a reminder
must not create or require recurrence.

## App outline from the reference screenshots

The reference screenshots are in `docs/exchange/screenshots.zip` (12 PNGs, Android,
dark theme). They show Microsoft To Do on Android and are the interaction and
visual reference: we build our own app with the same interaction model, not a
clone of Microsoft's backend or branding.

### Drawer / home screen

- Account header: avatar, name and email, chevron to switch account, search icon.
- Smart lists with counts: My Day, Important, Planned, Assigned to me, Flagged
  email, Tasks.
- Custom lists section (`Stuff`) with a collapsible header and overflow menu.
  Each list has an emoji, a name, an open-task count and a shared indicator.
  Lists can be reordered by dragging; an empty slot reads "Tap or drag here to
  add lists".
- A `Trash` list is shown among the custom lists.
- Footer: `New list` row plus a separate add-list icon.

### List view

- Title with emoji and a per-list accent colour; the title, checkboxes and
  `Completed` header use that colour. Back, share and overflow actions at the
  top.
- Task rows: leading circle checkbox, title, a metadata line (My Day sun, due
  date, repeat icon) and a trailing star to toggle Important. Completed tasks are
  shown struck through.
- `Completed` is a collapsible section with a count. Recurring tasks keep one
  completed entry per past occurrence, each with its own due date and repeat
  icon; the list is ordered by due date, with My Day items first.
- Inline composer at the bottom of the list: `Add a task` with a circle and a
  send arrow. Three quick chips sit below it: `Set due date`, `Remind me`,
  `Repeat`. A floating `+` button is shown when the keyboard is closed.

### Due date and reminder menus

- Due date: `No due date`, `Today (<weekday>)`, `Tomorrow (<weekday>)`,
  `Next week (<weekday>)`, `Pick a date`. The same menu is reachable from the
  quick chip and by long-pressing a task.
- Reminder: `Later today`, `Tomorrow (<weekday> 09:00)`,
  `Next week (<weekday> 09:00)`, `Pick a date & time`.

### Repeat menu

- Presets: `Daily`, `Weekdays`, `Weekly`, `Monthly`, `Yearly`, `Custom`.
- Custom opens a `Repeat every ...` dialog: a number plus a unit
  (`days`, `weeks`, `months`, `years`), weekday chips for weekly patterns, and
  `CANCEL` / `DONE`. The unit is freely chosen, so patterns like "every 2 days"
  do not depend on the weekday.

### General look and feel

- Dark-first Material UI, compact single-column lists, minimal chrome and
  colour-coded lists. Task creation and editing happen directly in the list.
- Behaviour we must add on top of the reference: background reminders
  (notification and location based) with minimal battery use.

### Our interpretation (deliberately not one-to-one)

The screenshots only inform the interaction model. Microsoft discontinued the
product, so there is no intent to mirror it:

- No Microsoft account, mail integration, shared lists, `Assigned to me` or
  `Flagged email`. Smart lists are My Day, Important and All tasks; Planned is
  the calendar tab. Today is My Day + overdue, a deliberate deviation from the
  reference Today agenda mix.
- The home screen is our own compact lists overview (the Lists tab) with
  smart-list cards and custom lists, not a navigation drawer with an account
  header.
- Android only, phone portrait. No iOS or tablet/landscape target. Dark-first
  with a light theme available; the palette and layout are our own.
- Scope guardrails: subtasks, tags, search and manual JSON backup are in;
  accounts, cloud sync, sharing, attachments, priority levels, trash/undo,
  notification actions, quiet hours, device-calendar sync and a live-location
  foreground service are out. See the gap analysis in `ROADMAP.md`.
- The differentiating requirements in this file stay ours: inline typing,
  analogue-clock time entry, notification and location reminders, a
  lightweight background mode, and recurrence such as "every 2 days" that is
  independent of the weekday.

## Implementation status

Stack: Ionic 9 + Angular 22 (standalone) + Capacitor 8, app id
`app.dirkstodo`. Sources live in `src/app`; the Android project is
`android/`. `README.md` lists what works and what is still open.

Working now: the three-tab Today / Planned / Lists shell with preserved tab
state, Today = My Day + overdue, a day-grouped Planned agenda, a redesigned
lists overview (settings gear, My Day feature card, smart rows, list rows with
the user-defined emoji, this-week completed card, brand footer), custom list
creation, single-line inline composer, redesigned task rows with a one-line
metadata line and a ring/tick completion animation, the full-screen task
detail editor (row tap) next to the edit orbit (pencil; schedule, remind,
place, repeat, priority/My Day, notes, move, delete, rename), multi-select
batch bar, due date and time (with analogue clock), repeat presets and custom
"every n days/weeks/months/years", reminder capture with local notifications
and a per-task lead time, a Leaflet/OSM location picker with Nominatim search,
radius and arrive/leave, the settings page (display margins rendered as an outer
frame across the shell — the page container is inset by the margins, with
headers, scrollers and footers inside it and the ink band outside the scroll
area — with
access/permission status and fix actions, reminder and map defaults, feedback
toggles, the JSON duplicate and restore, and reset), completion sound and
haptics, completed history for recurring tasks ("Done · next <date>"), local
persistence with a store migration to version 2, a regular JSON duplicate in a
user-picked Android SAF folder (one overwriting `dirks-todo-data.json`, at most
one export per 24 h plus `Export now`, restore only into an empty store and
otherwise an additive merge that reports the added counts), a light theme
(Settings → Display → Appearance with a Dark/Light segmented control, persisted
`theme` in settings with dark default, `src/theme/variables.scss` swapping token
values under `:root[data-theme='light']` with darker accent-text variants so
stacked content always contrasts, and `NativeAccess.setTheme` repainting the
status/navigation bars with dark icons on light), brand marks
(adaptive launcher icons, splash icon, favicon, `src/assets/brand/`), and a
debug APK built with `scripts/build-android.sh`.

`ROADMAP.md` is the milestone plan (M0 done, M1 in progress) and lists the
environment gaps.

Still open: native geofence arming — places are captured with the map picker,
but the OS fences are not yet registered — plus haptics and hardware back, the
keyboard-aware composer, the Planned month grid and selected-day agenda,
widgets and quick capture, search, subtasks/tags, drag reordering of lists, and
acceptance of notifications, exact alarms and geofences on a physical phone.
The API 36 emulator (headless via KVM) is available for device UI and flow
checks.

## Design basis

`design/dirks-todo-screen-basis.figcraft` is the visual reference for the
screens, with exported previews next to it. Page `Screens` holds eleven phone
screens; page `Light` holds the light-theme variants; page `Foundations` holds
colour, type, components and principles.

Interaction model captured there:

- A new task is only a single line to type into. Options appear after the
  task exists, on the row.
- A row is `(companion marker) (task + metadata) (select) (edit)`. `select`
  enters multi-select; `edit` opens the orbit.
- Edit is a full-screen orbit of round actions around the task, with the exit
  button in the top-right corner: Schedule, Remind, Place, Repeat, Delete,
  Move, Priority, Notes.
- Three tabs only: Today, Planned, Lists.
- Schedule merges date and time into one surface: day strip, analogue clock,
  24h value and reminder lead time. The clock is tap-to-set: the inner ring
  sets hours, the outer ring sets minutes, and the hands jump to the tapped
  angle instead of being dragged.
- Reminder starts from presets and links to a dedicated location reminder
  screen: place search, arrive/leave, radius on a map, geofence note.
- Multi-select replaces the tabs with a batch bar: complete, schedule, move,
  delete.
- Palette/type tokens: ink `#0E1116`, surface `#171B22`, elevated `#20252E`,
  mint `#5FD3A8`, amber `#F2B45C`, rose `#E4788B`, violet `#9D9BE8`,
  blue `#7FB7E8`; Inter; 8pt spacing rhythm; 44px touch targets.

The task list now uses the single-line composer, redesigned rows (complete,
select, edit), the detail editor on row tap and the orbit on the pencil, with
a batch bar for multi-select. Remaining to land the design: the merged
schedule surface, native geofence arming for the location screen and the
calendar.

## Design fidelity

Flat screen references live in `docs/reference/` (index and rules in
`docs/reference/README.md`), so agents do not need FigCraft to see a screen.

The `.figcraft` file is authoritative for geometry, colours, radii, type and
layer structure. Text placement in FigCraft is illustrative: font metrics and
text boxes make exact x/y offsets unreliable.

**Explicit centring rule:** if a box contains exactly one text run or one
symbol (buttons, chips, pills, badges, segmented options, icon tiles, orbit
actions, back/exit buttons), its content is centred both vertically and
horizontally in the implementation, regardless of the FigCraft text offset.
Use flex/grid centring, not the text layer's coordinates. This overrules exact
matching of FigCraft for that item.

Multi-line copy uses the design's padding and alignment intent, not arbitrary
text-layer positions. If the FigCraft is hand-corrected later, the new
geometry wins, but the single-content centring rule still applies.

Playwright captures the current app into `docs/screenshots/` and rewrites a
file only when its bytes differ; `docs/reference/` remains the FigCraft design
reference and is not overwritten by e2e.

## Background model

The user-facing objective stays: reminders arrive on time and at places, and
the app stays lightweight. The mechanism changes from "the app keeps running
in the background" to "the OS does the waiting":

- **Time reminders** are scheduled once with a local notification / alarm.
  They do not need a running app, a foreground service or a JavaScript runner.
  Exact alarms are a permission the user can revoke, so treat them as
  best-effort and show the state.
- **Place reminders** are native geofences registered at save time (Android
  `GeofencingClient` / proximity intents). The OS wakes the app on enter/leave
  and the app posts a notification. This needs background location permission,
  has a limited fence count and can be delayed by the OS; design for that
  instead of polling location.
- **Background Runner** is only for periodic housekeeping (for example the
  My Day rollover, history pruning or widget refresh). Its repeat interval is
  at least 15 minutes and is not exact, and it cannot do continuous location.
  It is not the reminder engine.
- **Foreground service** (Capawesome, Android-only) is reserved for an
  explicit, user-started "live location" session with a persistent
  notification and auto-stop. It is not used for everyday geofence reminders,
  because of battery, notification and Play policy cost.
- **Widgets** are a companion surface: today's tasks, quick add, complete and
  deep links into the orbit. They improve visibility and capture, but cannot
  trigger geofences or replace background execution.
- **Manual check-in** is the fallback when background location is denied: a
  widget or in-app action can mark "I'm here" and fire the location task
  without pretending it is automatic.

The old BackgroundTask/Cordova patterns and the 2019 dev.to approach are not
a basis: they only buy a short extension of the app's life, and iOS/Android
intervals are not guarantees.

# Information for persistent exchange across LLM coding agents (you!)

Please write to .agents/exchange.md.

Expected format:
# Update <date, session>

One sentence summary of what you did

## Touches concepts

- What concepts you touched (e.g. server comunication)

## Touches files

- What specific files you changed and where

## Design decisions by user

- What the user interaction declared should be dine
There is a diff marker in the document which must remain at the top of it:

PLEASEWRITEHEREWITHOUTDUPLICATING

This should remain at the top of the file and is the diff marker in case LLMs write weird characters to the exchange.md file. Always include it in the diff and basically edit the file using the edit tool by replacing this line with the line itself AND your added content afterwards. This automatically makes every new change be on top of the file. Your edit diff MUST include PLEASEWRITEHEREWITHOUTDUPLICATING.

You MUST write to this file whenever you receive a compression notice from the system, calls to compress your token use from the user, or otherwise feel you have reached a milestone (e.g. after setting up the folder structure).

## Intended framework

Ionic: https://ionicframework.com/docs

## Android Setup on this machine

.agents/local.md is a local non-checked file with instructions on what the Andoird dev environment is like on this machine. Read it, and if missing, this is the second task to do after updating the app outline based on the screenshots.

The interaction with the user should be:

- If you cannot reach an Android SDK installation
- If you need apt packages
- If there are unclear instructions in the local.md file