# Dirks ToDo

A fast, customisable task app: type tasks straight into the list, schedule them
with an analogue clock, get notified by time or place, and repeat tasks with
patterns like "every 2 days" that do not care about the weekday.

The interaction model is inspired by classic task apps; the UI, wording and
feature set are our own.

## Stack

- Ionic 9 + Angular 22 (standalone components, signals)
- Capacitor 8 (Android target)
- Local-first data in `localStorage`; no account or server

See `ROADMAP.md` for milestones and the current environment blockers.

## Run it

```sh
npm install
npm start              # web dev server on http://localhost:4200
npm run build          # production web bundle in www/
npm run test:unit      # Vitest unit tests
npm run lint           # eslint + e2e typecheck + prettier
npx playwright test    # e2e; also refreshes docs/screenshots on change
```

Android debug build:

```sh
./scripts/build-android.sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

`scripts/android-env.sh` picks a JDK with `javac` and the mounted Android SDK;
you can also `source` it before running Gradle yourself.

## Design

The screen design basis lives in `design/dirks-todo-screen-basis.figcraft`
(pages `Screens`, `Light` and `Foundations`); `design/preview-screens.png` and
`design/preview-foundations.png` are flat previews. Per-screen references are
in `docs/reference/`, with the centring/fidelity rules in its README.
Playwright writes current-app captures to `docs/screenshots/`, and only
rewrites them when the bytes change.

The v2 direction: a new task is a single line; each row has select and edit
buttons; edit opens an orbit of round actions around the task with the exit
button top-right; three tabs (Today, Planned, Lists), where Today is My Day +
overdue; schedule, reminder and geofenced location each get their own screen;
multi-select gets a batch bar. The analogue clock is tap-to-set: inner ring for
hours, outer ring for minutes, no dragging. The target is Android phone
portrait; dark is the default theme and a light theme is available in
Settings → Appearance.

## What works

- Three-tab shell (Today, Planned, Lists) with preserved state per tab
- Today is My Day plus overdue, with an inline composer and a completed-today
  section; Planned groups dated tasks by day
- Redesigned Lists tab: settings gear, My Day feature card, Important/All
  smart rows, list rows with the user-defined emoji, a this-week completed
  card and the brand footer
- Create lists with an emoji and accent colour
- Single-line inline composer: type and press Enter to add a task
- Redesigned task rows: a 66px row with a ring/tick completion animation, a
  one-line metadata line and a "Done · next <date>" note on recurring tasks
- Task detail editor: full-screen title/notes editing with due, repeat,
  reminder and place rows; row tap opens it, the pencil opens the orbit
- Multi-select batch bar: complete, schedule, move and delete
- Full-screen edit orbit with schedule, remind, place, repeat, priority,
  notes, move and delete; rename and complete from the centre
- Due date with a time picked on a tap-to-set analogue clock
- Repeat presets and a custom "every n days/weeks/months/years" editor with
  weekday selection for weekly rules
- My Day and Important toggles in the orbit's Priority sheet
- Reminders with a per-task lead time, scheduled as local notifications on
  Android
- Location picker on a Leaflet/OpenStreetMap map: Nominatim place search,
  tap/drag pin, radius chips and slider, arrive/leave trigger and "use my
  location"
- Settings page: display margins (separate top/bottom, 4px steps) applied as a
  real outer frame across the shell — the page container is inset by the
  margins, so headers, scrollers and footers all sit inside it and content
  cannot scroll under the band while the ink stays edge to edge — access
  status for notifications, exact alarms and background location with fix
  actions, reminder defaults, map defaults (geofence radius 100/200/500/1000 m,
  200 m default; arrive/leave, arrive default) used when a task gets a new
  place, sound/vibration, a test notification, the JSON duplicate (labelled a
  duplicate, not a sync or a true backup) and a reset with confirmation
- Light theme: a Dark/Light segmented control under Settings → Display →
  Appearance with a live switch (`theme` persisted in settings, dark default);
  `src/theme/variables.scss` swaps token values only, so components keep one
  vocabulary while accent text darkens to stay legible (mint `#157F5F`,
  amber `#8A5A0F`, rose `#B3374E`, violet `#5F5CA8`, blue `#2A6A9C`) and
  stacked content always contrasts (white card on near-black text, measured
  18.3:1 body, muted 6.0:1, accent text ≥4.5:1). Native `NativeAccess.setTheme`
  repaints the status/navigation bars and picks dark icons on light
- Completion feedback: synthesised sound and haptics, toggled in Settings
- Brand: orbit-check mark as adaptive launcher icons (incl. monochrome),
  Android-12 splash icon, favicon and `src/assets/brand/` SVGs
- Recurring tasks keep one completed entry per occurrence
- Data persists locally between launches, migrated to store state version 2
- Regular JSON duplicate: pick a folder once via Android SAF (the grant is
  remembered) and the app overwrites a single `dirks-todo-data.json` there, at
  most once per 24 h on app open plus a manual `Export now`; a restore replaces
  only a completely empty store, otherwise it merges additively (union by id,
  local entries win, nothing deleted) and reports the added list and task counts

## Still open

- Native geofence arming: places are captured on the task with the map
  picker, but the OS fences are not registered yet
- Month-grid calendar with a selected-day agenda in the Planned tab
- Haptics and hardware-back handling in the tab shell
- Keyboard-aware composer in the tab layout
- Home-screen widgets and quick capture
- Search across tasks, notes and lists
- Subtasks/checklists and tags
- Schema migrations for future data-model fields; the JSON duplicate is
  Android-only, so a web build can neither export nor restore
- Light-theme gaps that remain: OSM map tiles stay light in both themes (only
  the map chrome follows the theme), the launch theme/splash stays dark, and
  hand-edited list colours are not contrast-guaranteed in light
- A lightweight native background scheduler and battery budget
- Drag to reorder lists (manual task order is out of scope)
- Device acceptance for time notifications, exact alarms and geofences: the
  API 36 emulator is available for the flows, but battery/OEM behaviour still
  needs a physical phone

See the feature-gap analysis and explicit out-of-scope list in `ROADMAP.md`.

## Layout

```
src/app/core/          models, date helpers, recurrence, selection, store,
                       reminders, settings, backup, feedback, permissions,
                       geocoding
src/app/pages/tabs/    the Today / Planned / Lists tab shell
src/app/pages/lists/   lists overview (Lists tab)
src/app/pages/list/    task board: list, Today and Planned views, orbit wiring,
                       composers and pickers
src/app/pages/settings/ settings: display, access, reminders, map, backup,
                       feel, about
src/app/components/    analogue clock, task orbit, task row, task detail,
                       location picker
scripts/               JDK/SDK detection and Android build
android/               Capacitor Android project
```
