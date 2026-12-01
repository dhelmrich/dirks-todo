# Dirks ToDo — Roadmap

Updated 2026-12-01. Android-first Ionic app for fast, local-first task
management with time and place reminders.

**Current state:** scaffold, Android build, task store, recurrence engine,
local notifications, design basis v2 and flat screen references are in place.
The v2 task shell is implemented: single-line composer, select/edit rows,
multi-select batch bar, the full-screen orbit and the three-tab
Today / Planned / Lists shell. Today is My Day + overdue; Planned groups dated
tasks by day until the M4 month grid. The 2026-12-01 feature wave added the
redesigned task rows and the full-screen detail editor, the settings page
with access/permission status, the Leaflet/OSM location picker (place capture
only — the OS fence registration is pending), completion sound/haptics and
the brand marks. The same wave added a regular JSON duplicate in a user-picked
Android folder with additive restore, Settings map defaults and display margins
rendered as a real outer frame. Remaining M1 work: haptics, hardware back and
the keyboard-aware composer. A follow-up wave then finished the light theme:
token swap, the Appearance control, the native system-bar switch, a theming
e2e spec with contrast assertions, and the FigCraft `Light` page. This revision
adds a feature-gap analysis and records the scope decisions from 2026-12-01.

Legend: `✅` done · `◐` partial · `☐` planned · `➖` out of scope

## Scope summary (2026-12-01)

- **Categories** = the two anchors are usage patterns, not list types. List
  names/emoji/colours are user-defined and editable; behaviour is never
  inferred from a list's name. Recurrence stands alone (no reminder required)
  and every reminder is an explicit per-task opt-in.
- **Today** = My Day + overdue. This is a deliberate deviation from the
  FigCraft Today agenda mix: dated tasks live in Planned, and reminders/places
  without a due date stay in their list.
- **Navigation** = Today / Planned / Lists. Important and All tasks remain as
  filters/cards; the Planned tab replaces the Planned smart list; the My Day
  card is a shortcut to Today.
- **Platform** = Android only, phone portrait. No iOS, no tablet/landscape.
  Dark-first plus a light theme.
- **Task model** = title, notes, Important, My Day, due date/time, reminder,
  place, repeat, **subtasks/checklists**, **tags/labels**. No priority levels,
  attachments, trash or manual task order.
- **Reminders** = configurable lead time. No notification actions, quiet
  hours, repeat end date/count or per-occurrence edits.
- **Location** = full map + place search + radius + native geofence. No
  live-location foreground service.
- **Calendar** = local tasks only. No device-calendar reads or writes.
- **Data** = local-first + a regular JSON duplicate in a user-picked Android
  folder, merged additively on restore. No cloud sync, accounts or sharing.
- **Widgets** = small next-task/today count + medium today list, with quick add
  and deep links.
- **Utilities** = search in; trash/undo and manual task order out; list
  reordering remains as previously planned.

## M0 — Foundation

`✅` Completed

- Ionic 9 + Angular 22 + Capacitor 8 scaffold, app id `app.dirkstodo`
- Android project, debug build and `scripts/build-android.sh`
- Local task store, lists, completion history, recurring occurrences
- Recurrence engine (`every n days/weeks/months/years`, weekly weekdays)
- Local notification scheduling for time reminders
- Design basis v2 and per-screen references (`docs/reference/`)
- Background model and design-fidelity rules documented in `AGENTS.md`

## M1 — V2 task shell

`◐` In progress · screens 1, 2, 7, 9 (Planned uses day groups until screen 8)

Goal: make the approved task-first interaction real.

- `✅` Three-tab shell: Today, Planned, Lists, with preserved tab state
- `✅` Today = My Day + overdue, with a collapsed Completed section limited to
  occurrences finished today
- `✅` Smart-list reconciliation: Important and All tasks stay as cards;
  Planned tab replaces the Planned card; My Day card links to Today
- `✅` Planned tab: dated tasks grouped by day (month grid is M4)
- `✅` Single-line composer at the bottom; Enter adds, no metadata chips
- `✅` Task row: completion marker, title + metadata, select, edit
- `✅` Selection mode and batch bar: complete, schedule, move, delete
- `✅` Orbit editor: X top-right, eight actions around the task
- `✅` Wire orbit actions to existing data: schedule, reminder, place, repeat,
  priority, notes, move, delete (plus rename and complete from the centre)
- `✅` Task row redesign: 66px row, ring/tick completion animation, one-line
  metadata, recurring completion note, select and pencil buttons
- `✅` Task detail editor: full-screen title/notes editing with due, repeat,
  reminder and place rows; row tap opens it, the pencil keeps the orbit
- `✅` Settings menu: display margins (separate top/bottom, 4px steps with
  live preview) applied as a real outer frame across the shell, access/
  permission status with fix actions, reminder defaults, map defaults (radius,
  arrive/leave), sound/vibration, test notification, feedback toggles, the JSON
  duplicate/restore section and reset
- `✅` Access layer: `NativeAccess` plugin reporting notification, exact-alarm
  and background-location status; manifest permissions declared
- `✅` Location picker (capture side): Leaflet/OSM map, Nominatim search,
  radius chips/slider, arrive/leave, "use my location"; the OS geofence
  registration is pending (see M3)
- `✅` Feedback: completion sound (Web Audio) and haptics, gated in Settings
- `✅` Brand: orbit-check logo, adaptive launcher icons incl. monochrome,
  splash icon, favicon and `src/assets/brand/` marks
- `◐` Empty states, reduced motion, haptics, hardware back (empties and
  reduced motion are in; haptics and hardware-back wiring are still open)
- `◐` Tab bar safe area and keyboard-aware composer (safe area is in; the
  keyboard-aware composer is still open)
- `✅` Unit tests for selection and orbit state; e2e for add/select/edit,
  Today/Planned semantics and tab-state preservation

**Done when:** the three tabs are usable end to end with the Today semantics
above, state survives restart, and the debug APK is rebuilt.

## M2 — Schedule and time reminders

`◐` Core date/time model exists

- `☐` Schedule screen: day strip, analogue clock, 24h value, reminder lead
  time
- `☐` Persist a lead time (for example “30 minutes before”) and keep the
  reminder attached when the due date or time changes
- `☐` Tap-to-set clock (inner ring = hours, outer ring = minutes) already in
  the component; connect it to the schedule state
- `✅` Notification permission status (`POST_NOTIFICATIONS`) and exact-alarm
  state, including the denied/limited state, with fix actions in Settings
- `☐` Schedule, update and cancel a notification whenever a task changes
- `✅` Recurring tasks move the reminder with the next occurrence (lead time or
  clock time preserved)
- `☐` Reschedule after reboot, app update and timezone change
- `✅` Channel: task reminders (plus a silent channel)
- `☐` Tests for tap snapping, DST/date edges and notification IDs
- `➖` Notification actions (complete/snooze), quiet hours, repeat end
  date/count and editing one occurrence instead of the series

**Done when:** a reminder fires while the app is closed, reschedules correctly
after edits and timezone/boot changes, and the UI tells the truth when exact
alarms are not available.

## M3 — Location reminders

`◐` Place capture is in; geofence arming is the next milestone work

- `☐` Choose the native geofencing implementation: small plugin around Android
  `GeofencingClient` vs a maintained community plugin (Android only)
- `✅` Replace the free-text `reminderLocation` with a structured place: name,
  address, latitude, longitude, radius, arrive/leave trigger
- `✅` Place search, map with radius and geocoder: decided as Leaflet + OSM +
  Nominatim
- `◐` Background-location permission flow: status and fix actions exist in
  Settings; the rationale copy and system-settings hand-off remain
- `☐` Arm/disarm fences on create, edit, complete, delete and list delete —
  capture exists (map picker, stored place, radius, trigger), but the OS
  fence registration is still pending
- `☐` Re-register after reboot, app update, location toggle and timezone
  change
- `☐` Enter and leave triggers; radius; status: armed, limited, needs
  permission
- `☐` Test-fence action and manual “I’m here” fallback
- `☐` Handle the platform fence limit and surface errors
- `☐` Emulator mock-location test plus a physical-phone test with the app
  force-stopped
- `➖` A continuous live-location foreground service

**Done when:** arriving at or leaving a saved place posts a notification with
the app closed, and the battery cost stays in the geofence range. The emulator
covers permissions, arming and mock-location triggers; battery cost and OEM
behaviour need a physical phone.

## M4 — Planned calendar

`☐` Screen 8

- `☐` Local tasks only: no device-calendar reads or writes
- `☐` Month grid with task dots, selected day, month navigation
- `☐` Day agenda with inline add line
- `☐` Deep link from calendar rows into the orbit editor
- `☐` Keep Today, calendar and list due dates in sync
- `☐` Overdue and undated sections
- `☐` Swipe months while the selected agenda stays anchored
- `➖` Device-calendar read-only agenda and two-way sync

**Done when:** scheduling from the calendar and from a task produce the same
state, and the agenda stays anchored while swiping months.

## M5 — Widgets and quick capture

`☐` Companion surface, not a background engine

- `☐` Native data bridge: mirror tasks into a widget-readable store
  (SharedPreferences/SQLite) because an Android widget cannot read the
  WebView’s `localStorage`
- `☐` Small widget: next task / today count
- `☐` Medium widget: today list with complete actions
- `☐` Quick-add entry that opens the composer
- `☐` Deep links into Today, a list, or the orbit
- `☐` Manual “I’m here” action for denied background location
- `☐` Refresh on data change; periodic refresh is best-effort
- `☐` Choose and document the widget update frequency/battery trade-off

**Done when:** the widget is useful without opening the app, reads the same
task data as the UI, and never depends on background location.

## M6 — Background housekeeping

`☐` Only if needed after M1–M5

- `☐` Decide My Day rollover: automatically at midnight or on first open
- `☐` Decide whether history pruning or widget refresh needs the Background
  Runner
- `☐` Keep the runner to short periodic work; 15-minute minimum, non-exact
- `☐` Never put time reminders or geofences in the runner

**Done when:** either the runner is justified with measured work, or it is
explicitly dropped.

## M7 — Hardening and release

`☐`

- `◐` Playwright e2e expansion (15 tests, including a settings spec for
  margins, map defaults and the Android-only backup notice, and a theming spec
  for the token swap and contrast; screenshots in `docs/screenshots/`;
  schedule, calendar and location flows still need coverage)
- `◐` Data schema versioning and migrations from `dirkstodo.state.v1`
  (store version 2 is in and the JSON duplicate round-trips `history`, `place`
  and `reminderLeadMinutes`; migrations for the M8 fields remain)
- `◐` Regular JSON duplicate: an Android SAF folder chosen once with a
  persisted grant, one overwriting `dirks-todo-data.json`, at most one
  auto-export per 24 h plus `Export now`; restore replaces only an empty store,
  otherwise merges additively (union by id, local wins) and reports the added
  counts. No cloud sync, and web shows “Available on the Android app.”
- `◐` Settings/permissions hub: access, notification/exact-alarm and
  location status, display margins, map defaults and the JSON duplicate section
  are in; My Day rollover remains
- `☐` App icon and splash artwork
- `☐` Accessibility pass: focus order, labels, contrast, font scaling
- `☐` Performance and battery profile on a mid-range phone
- `☐` Permission copy and denied-state flows reviewed
- `☐` Localisation structure (strings, dates, plural rules, week start)
- `☐` Release signing, versioning, AAB, privacy notes for background location
- `☐` Device matrix: stock Android plus one aggressive OEM
- `☐` On-device acceptance: notification delivery, exact alarms, geofences
  with mock location; physical phone for OEM/battery behaviour

## M8 — Post-v1 confirmed features

`☐` In scope, after the release path is stable

- `☐` Task-detail surface for notes, subtasks and tags, opened from the orbit
  centre or the Notes action without adding a ninth orbit bubble
- `☐` Subtasks/checklists: add, complete, reorder, progress, and a clear rule
  for how subtasks affect parent completion
- `☐` Tags/labels: global labels, chips, filtering and search integration
- `☐` Search: local search across titles, notes, subtasks, tags, lists and
  completed history
- `✅` Light theme: `:root[data-theme='light']` swaps token values with no
  component change, accent text uses darker variants, dark stays the default;
  Settings → Display → Appearance switches it live; `NativeAccess.setTheme`
  recolours the status/navigation bars and icon appearance; `theme.spec.ts`
  asserts the attribute, tokens, persistence and stacked-content contrast
- `✅` FigCraft light-theme reference page (`Light`) and refreshed screenshots,
  including the six light captures in `docs/screenshots/`
- `☐` Settings surface polish once My Day rollover joins the page

**Done when:** the task-detail model is migrated and searchable, both themes
pass contrast and screenshot review (light is in, with contrast checks in the
theming spec), and the new fields survive export/import.

## Feature gap analysis (2026-12-01)

### Already implemented

- Local lists, tasks, completion history and recurring occurrences.
- Recurrence engine with `every n days/weeks/months/years` and weekly weekdays.
- v2 composer, redesigned task rows, the task detail editor, multi-select
  batch bar and the full-screen orbit.
- Due date and time, the tap-to-set analogue clock, and absolute local
  notification scheduling with a per-task lead time.
- Structured place with a Leaflet/OSM location picker (Nominatim search,
  radius, arrive/leave); the OS geofence registration is still pending.
- Settings page: display margins as an outer shell frame, access/permission
  status with fix actions, reminder and map defaults, feedback toggles, the
  regular JSON duplicate (folder, export, additive restore) and reset.
- Completion sound and haptics; store state version 2 migration; notification
  channels.
- Dark and light themes: one token layer (`src/theme/variables.scss` with
  `:root[data-theme='light']`), the Appearance toggle, separate accent-text
  variants, measured stacked-content contrast and native system-bar styling.
- Brand marks: adaptive launcher icons, splash icon, favicon and SVG assets.
- Android debug build, API 36 emulator and on-device UI checks.

### Missing or incomplete by area

| Area | Present | Missing / next | Where |
|---|---|---|---|
| Shell | Three tabs, Today = My Day, redesigned lists overview, detail editor, orbit, batch bar | Haptics/back, keyboard-aware composer | M1 |
| Task detail | Title, notes, Important, My Day, a full-screen detail editor | Subtasks, tags, search | M8 |
| Schedule | Due date, time, clock in a sheet, lead time | Merged schedule screen, 24h value | M2 |
| Reminders | Absolute local notification, lead-time field, channels, permission/exact-alarm status UI | Follow-due-time, reschedule after boot/timezone/app update | M2 |
| Recurrence | Interval/unit/weekdays, infinite, history | End date/count and per-occurrence edits are out; keep series edits | M2 / out |
| Location | Structured place, Leaflet/OSM picker with search/radius, arrive/leave | Geofence arming, re-register, background-location rationale, test/manual fallback | M3 |
| Calendar | Smart “Planned” list | Month grid, agenda, inline add, deep links, overdue/undated | M4 |
| Widgets | None | Small/medium widgets, native data bridge, quick add, deep links, refresh | M5 |
| Background | OS-first notification/geofence decisions | My Day rollover, history pruning, widget refresh, runner decision | M6 |
| Data | `localStorage` with store state version 2 migration; folder JSON duplicate with additive restore | Storage errors, migrations for new fields | M7 |
| Settings | Settings page: margins as an outer frame, access/permission status, reminder and map defaults, feedback, JSON duplicate/restore, reset, the Appearance Dark/Light control | My Day rollover | M7 |
| Discovery | None | Search | M8 |
| Theming | Dark and light: token swap on `data-theme`, Appearance control, darker accent-text variants, native status/nav bar switch, contrast checks in `theme.spec.ts` | Map-tile theming (OSM tiles stay light) and a light launch theme/splash; hand-edited list colours are not contrast-guaranteed | M8 |
| Quality | Lint, 112 unit tests, 15 e2e tests, device captures (dark and light) | Accessibility, localisation, performance/battery, release signing, device matrix | M7 |

### Data-model additions

- `Task.subtasks?: Subtask[]`
- `Task.tags?: string[]`
- `Task.reminderLeadMinutes?: number`
- `Task.place?: Place` (replacing the `reminderLocation` string; migrate old
  values)
- `TaskList.sortOrder?: number` for the remaining list-reordering work
- No list-type enum: categories are usage patterns, names are user-defined, and
  recurrence/reminders stay per-task and independent
- `StoreState.version` and `StoreState.settings` (`theme: 'dark' | 'light'` is
  stored; My Day rollover follows its feature)
- `Place = { name, address, lat, lng, radiusMeters, trigger: 'arrive' |
  'leave' }`
- `Subtask = { id, title, done }`
- Deliberately absent: `repeat.endDate/count`, `deletedAt`, task `sortOrder`,
  priority levels, attachments.

Store state version 2 ships the tolerant migration under the unchanged
`dirkstodo.state.v1` key; `Task.place` and `Task.reminderLeadMinutes` are
live, the remaining fields follow their features.

### Architecture gaps

- **Widget data bridge:** `localStorage` lives inside the WebView. A native
  widget cannot read it, so M5 needs a mirrored store (SharedPreferences,
  SQLite or a small Capacitor plugin) updated on every task change.
- **Notification reliability:** the notification channels, the permission
  status screen and fix actions exist; rescheduling after boot/timezone/app
  update is still missing.
- **Location stack:** place capture is in (structured place, Leaflet + OSM +
  Nominatim, radius, arrive/leave). M3 still needs background-location
  permission rationale, `GeofencingClient` (or a community plugin), fence
  arming and re-registration handling.
- **Task-detail surface:** adding subtasks and tags must not add a ninth orbit
  bubble. Use the orbit centre or Notes action to open a detail sheet/screen;
  the full-screen detail editor hosts title and notes today.
- **Search:** local search needs a stable query over titles, notes, subtasks,
  tags, lists and completed history; it should not block typing.
- **Light theme:** the token layer covers light (`:root[data-theme='light']`,
  accent-text variants, ink on fills) and the theming spec asserts contrast, so
  the app's own surfaces are done. Still dark-only or unverified: the OSM raster
  tiles (the map chrome follows the theme), the launch theme/splash, and list
  colours that a user hand-edits without a light-background contrast check.
- **Settings hub:** the settings page exists (margins as an outer frame,
  access/permission status, reminder and map defaults, the JSON
  duplicate/restore section, feedback, reset); My Day rollover still needs to
  join it.
- **Schema migration and duplicate:** the JSON file carries a format marker and
  the store version, and an unrecognised file is rejected whole instead of
  half-imported. Restore replaces only an empty store and otherwise merges
  additively; it is a duplicate of local data, not a backup or a sync, and web
  offers no export or restore. Migrations for the M8 fields remain.

### Recommended order

1. Finish M1 shell semantics and the Today/Planned/Lists reconciliation.
2. M2 schedule, lead time and notification reliability.
3. M3 map, structured place and geofences.
4. M4 local calendar.
5. M5 widgets, starting with the native data bridge.
6. M6 housekeeping decision.
7. M7 schema migration, the JSON duplicate, settings, accessibility and
   release.
8. M8 subtasks, tags and search.

### Explicitly out of scope (2026-12-01)

- iOS and tablet/landscape layouts.
- Accounts, mail integration, shared lists, `Assigned to me`, `Flagged email`
  and any Microsoft backend/branding.
- Attachments/files and priority levels beyond the Important flag.
- Trash/undo delete and manual task order. Deletion stays immediate after
  confirmation; list reordering remains planned.
- Notification actions (complete/snooze), quiet hours, repeat end date/count
  and per-occurrence edits. Recurrence stays infinite and series-edited.
- Device-calendar reads/writes, cloud sync, accounts and sharing.
- A continuous live-location foreground service.
- Import from other apps (including Microsoft To Do); only the app’s own JSON
  duplicate is in scope.
- Multiple places per task; one place per task.

## Decisions already made

- **OS-first background:** time reminders are alarms; place reminders are native
  geofences. The app does not run in the background to watch location.
- **Foreground service:** only for an explicit “live location” session; not in
  the first release.
- **Widgets:** companion surface; not a geofence trigger.
- **Manual check-in:** fallback when background location is denied.
- **Design:** FigCraft geometry is authoritative; text placement is
  illustrative. Single-content boxes are centred on both axes.
- **Categories:** the anchors are usage patterns, not list types. List names,
  emoji and colours are user-defined and editable; behaviour is never inferred
  from a name. Recurrence works without a reminder, and reminders are explicit
  per-task opt-ins.
- **Today:** My Day + overdue, not the full agenda mix in the reference. The
  Completed section shows occurrences finished today; the inline composer adds
  to the first custom list and marks the task My Day.
- **Planned:** the tab groups dated tasks by day now; the month grid and
  selected-day agenda replace that grouping in M4.
- **Navigation:** three tabs; Important/All tasks remain filters/cards; Planned
  tab replaces the Planned smart list; My Day card links to Today.
- **Platform:** Android only, phone portrait; dark-first plus light theme.
- **Task model:** subtasks and tags are in; priority levels and attachments are
  out.
- **Utilities:** search and the regular JSON duplicate are in; trash/undo and
  manual task order are out; list reordering remains.
- **Reminders/recurrence:** configurable lead time is in; notification actions,
  quiet hours, end date/count and per-occurrence edits are out.
- **Location:** full map + place search + native geofence; no live session.
- **Calendar/data:** local tasks only; no device-calendar sync, cloud sync,
  accounts or sharing.

## Environment needs

| Item | State | Need |
|---|---|---|
| Node 24 / npm | ✅ | none |
| JDK 21 with `javac` | ✅ | none |
| Android SDK 36 / build-tools | ✅ | none; build-tools 35 was pulled by AGP |
| Gradle wrapper | ✅ | network to `services.gradle.org` |
| Playwright Chromium | ✅ | runs directly; libraries are installed |
| Fonts for Chromium | ✅ | DejaVu/Liberation + Noto Color Emoji installed |
| Android device or emulator | ✅ | emulator 37.3.10 + API 36 image + AVD `dirks-todo-api36` run headless via KVM |
| Root/apt | ☐ | not available; `isolate-dependency` is also missing from the base image, so no package request can be made until the host rebuilds it |

After the 2026-12-01 reassessment, the emulator and API 36 system image are
installed under `/opt/android-sdk` and the debug APK installs and runs on the
headless AVD. Playwright's required libraries and fonts are installed;
`ldd` reports no missing libraries and the five e2e tests pass without a
`/tmp` sysroot. The optional extras still reported by
`playwright install-deps --dry-run chromium` (`xvfb`, extra font packs) are not
needed for the headless shell.

## Risks

- **Background location** permission is a separate, easily denied grant; the
  product must degrade to a manual check-in.
- **Geofence latency** is normal. Copy must promise “when you arrive”, not
  “instantly”.
- **OEM battery managers** can delay fences/notifications; avoid promising
  behaviour the OS does not guarantee.
- **Play policy** for background location and foreground services needs a
  clear disclosure.
- **Widgets** cannot replace background execution and are bounded by update
  frequency. They also need a native data mirror because `localStorage` is
  invisible to an Android widget.
- **Light theme** is in and token-driven, but it doubles visual QA: new screens
  must be checked in both themes, the OSM tiles and the launch splash are still
  dark, and user-chosen list colours can miss contrast on the light paper.
- **Subtasks, tags and search** expand the data model and must ship with a
  migration and a duplicate round-trip.
- **Map provider** choice affects API keys, network use, privacy and offline
  behaviour.
- **Emulator limits** cover UI checks, but OEM battery managers, real geofence
  latency and notification delivery still need a physical phone for sign-off.

## Open questions

- List defaults: should a list offer optional, user-chosen defaults (for
  example a default reminder mode or repeat interval) without becoming a fixed
  list type? Or should everything stay per-task?
- Geofencing: custom native plugin or a maintained community package?
- Map: Google Maps + Android Geocoder, or MapLibre/OSM + Nominatim? What are
  the API-key, offline and privacy constraints?
- Widgets: mirror to `@capacitor/preferences`, native SQLite, or a custom
  plugin? What refresh cadence is acceptable?
- Should My Day roll over automatically at midnight or on first open?
- Today shows a collapsed Completed section of occurrences finished today; the
  inline composer adds to the first custom list and marks the task My Day.
  Both are working decisions from 2026-12-01, open to revision.
- Reminder lead time: fixed presets (5/10/30/60 minutes) or a custom value?
- Task detail: where do subtasks/tags live without a ninth orbit bubble, and
  are tags global or per-list?
- Search: where is the entry point, and does it include completed history by
  default?
- Light theme leftovers: do OSM tiles need a tinted/proxied style, should the
  launch splash follow the stored theme, and should hand-picked list colours be
  clamped to a contrast floor?
- JSON duplicate: is at most one auto-export per 24 h the right cadence, and
  should the folder be changeable after the first choice?
- Exact-alarm fallback: what copy and behaviour when the permission is denied?
- Is the manual “I’m here” widget action wanted even when permissions are
  granted?
- List reordering: is the empty “tap or drag here to add lists” slot still
  wanted?
