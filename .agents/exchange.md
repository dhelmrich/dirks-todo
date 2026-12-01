PLEASEWRITEHEREWITHOUTDUPLICATING

# Update 2026-12-01, session (Light theme phase 2: runtime tokens, Appearance, native bars)

Light mode is now implemented end to end: a token layer with dark defaults, a persisted `theme` setting with a live switch, every screen and modal migrated off hardcoded surfaces, and dark on dark system-bar icons on Android.

## Touches concepts

- Token layer: `:root` keeps the dark values; `:root[data-theme='light']` swaps values only. Added `theme` to `AppSettings` (default `dark`, sanitized) and an effect that writes `data-theme`, `color-scheme`, the Ionic `ion-palette-dark` class on `<html>` and the `theme-color`/`color-scheme` metas. An inline script in `index.html` applies the stored theme before first paint (no light flash).
- Ionic palette switched from `dark.always.css` to `dark.class.css` so the overlays (action sheet, alert, popover, datetime) follow the theme. Light-scoped Ionic fixes: alert/popover primary text uses the accent text token (bright mint fails on white), tab bar and composer are a raised white surface, tab selected label is the accent text token.
- Accent role split: `--app-<name>` is the bright fill, `--app-<name>-text` is the readable ink, `--app-on-accent` / `--app-on-accent-ink` are inks for bright fills. `accentText()` maps a list/smart/orbit colour to its token at runtime so the same TS data works in both themes. Added a sixth `bronze` text token for the app's sixth list colour.
- Native: `NativeAccess.setTheme({theme})` in `NativeAccessPlugin` sets status/nav bar colour and `WindowInsetsControllerCompat` light-appearance flags; the web wrapper is fire-and-forget and gated on `Capacitor.isNativePlatform()`. No new dependency (`androidx.core` is already transitive via appcompat).
- Brand: added `lockup-light.svg` / `mark-light.svg` (ink text/check) and selected them by theme.
- Tests: dark screenshots 01–05 stayed byte-identical; 06–07 were only transiently touched by a `#0b1512` ink that was restored via `--app-on-accent-ink` and are stable again. Added light captures Today/Lists/Settings plus the light orbit and date sheet.

## Touches files

- `src/theme/variables.scss` — full token table, light overrides, accent text/fill split, line scale, clock/map/overlay tokens
- `src/global.scss` — `dark.class.css`, light action-sheet/alert/popover surfaces
- `src/index.html` — pre-paint theme script, dynamic `theme-color`
- `src/app/core/theme.util.ts` (+ spec) — `AppTheme`, `accentText`, `applyTheme`
- `src/app/core/settings.service.ts` (+ spec) — `theme`, sanitize, effect
- `src/app/core/native-access.ts` — plugin method + `setNativeTheme`
- `src/app/components/{task-row,task-detail,task-orbit,time-clock,location-picker}` — tokens, text variants, `--accent-text`
- `src/app/pages/{list,lists,settings,tabs}` — tokens, accent text, light footer/tab surfaces, Appearance UI
- `src/assets/brand/{lockup,mark}-light.svg` — new
- `android/.../NativeAccessPlugin.java` — `setTheme`
- `e2e/theme.spec.ts` (new), `e2e/screens.spec.ts` — light flow, contrast, alerts, captures
- `docs/screenshots/light-01-today.png`, `light-03-lists.png`, `light-04-settings.png`, `light-05-edit-orbit.png`, `light-06-date-sheet.png`, `light-07-settings-access.png` — new

## Design decisions by user

- Light is full parity with dark: same roles, swapped values; accent fills stay bright and pair with ink `#12151A`; every accent gets a darker text variant
- Directly stacked fills and text must always differ (white card → near-black text); no accent text on its own fill
- Dark appearance must remain pixel-identical; no commit
- The map stays OSM-light in both themes; the launch/splash theme stays dark-first (no light splash yet)


# Update 2026-12-01, session (Settings bottom band: explicit inner frame)

Settings is the only page whose band is not carried by a footer, so its scroller is now clipped by an explicit `.frame` box inside the padded host, and the host bottom padding adds a WebView system inset on top of the user margin (never as the band itself).

## Touches concepts

- Frame inside the frame: `app-settings` keeps `padding-top: var(--app-margin-top)`, and `padding-bottom: calc(env(safe-area-inset-bottom, 0px) + var(--app-margin-bottom, 0px))`. The inset only adds safety; with `env()` at 0 the band is exactly the user margin.
- `.frame { display:flex; flex-direction:column; flex:1; min-height:0; overflow:hidden }` wraps header + `ion-content`. Host padding alone constrains a flex child, but an `ion-content` sized from the viewport (its shadow `.inner-scroll` is `position:absolute; inset:0`) can still paint over the band; the frame clips at its border box, which is the margin line.
- Device finding: the API 36 emulator's WebView is *inset* by the system bars in both navigation modes (`innerHeight` 815 of 915 CSS px in 3-button, 839 in gesture; `window.innerWidth` 412), and reports `env(safe-area-inset-bottom) = 0px` and `--ion-safe-area-bottom: 0px`. So the measured geometry is already correct there (Settings host 0..815, frame 48..767 at margin 48, content 132..767, scroller `scrollHeight` 2241) and the phone-only failure mode was reproduced by forcing the scroller to escape: with `.frame { overflow: visible }` the content paints through the band; with the committed `overflow: hidden` it is clipped at the margin line.
- The other pages are unchanged: tab bar and composer still own their own inset inside the frame, so they are not double-inset.

## Touches files

- `src/app/pages/settings/settings.page.html` — header + content wrapped in `<div class="frame">`
- `src/app/pages/settings/settings.page.scss` — `.frame` clip box, bottom padding now `calc(env(safe-area-inset-bottom, 0px) + var(--app-margin-bottom, 0px))`
- `e2e/settings.spec.ts` — Settings assertions now check the band exists (top 48 px, bottom >= 48 px, so an added system inset cannot fail the test), the `.frame` bottom sits on the margin line, and the content bottom is at or above it before and after scrolling to the end

## Design decisions by user

- The user margin is a hard pixel band that must hold on Settings; system insets may only add safety, never be the mechanism
- Settings is the scrollable page without a footer, which is why it failed while tab/composer pages looked fine; popouts are a suspected further case
- No reliance on stale-APK reasoning, no commit


# Update 2026-12-01, session (FigCraft light theme, phase 1 of 2)

Added page `Light` to the FigCraft basis: three light screens, the full light palette with computed contrast, and the stacking rules; four reference PNGs and the docs are updated.

## Touches concepts

- Light palette in the same roles as the dark basis: paper `#F3F4F7`, surface `#FFFFFF`, elevated `#E9ECF1`, text `#12151A`, muted `#5B6472`, line `#12151A` at 10%.
- Accents split into a bright fill and a darker text variant (mint `#5FD3A8`/`#157F5F`, amber `#F2B45C`/`#8A5A0F`, rose `#E4788B`/`#B3374E`, violet `#9D9BE8`/`#5F5CA8`, blue `#7FB7E8`/`#2A6A9C`). Accent fills always pair with ink; chips are a 10–14% tint of the bright accent plus the darker accent text.
- Stacking rule: directly stacked content must differ — no white on white, no near-black on near-black, no accent text on accent fill (`#157F5F` on `#5FD3A8` is 2.7:1).
- Verified contrast: body 18.3:1, muted 6.0:1, mint text 5.0:1 (4.51:1 on paper), ink on mint 9.9:1, accent text on its 12% tint 4.6–5.5:1.

## Touches files

- `design/dirks-todo-screen-basis.figcraft` — new page `Light` (id 1445) with frames `L1 Today` (1459), `L2 Lists` (1460), `L3 Settings` (1461), palette strip, contrast notes and rules
- `docs/reference/light-01-today.png`, `light-02-lists.png`, `light-03-settings.png` (780×1688) and `light-overview.png` (1600×1700)
- `docs/reference/README.md` — new “Light theme” section with the four files and the palette summary
- `AGENTS.md` — design-basis sentence now also names page `Light`; the “still open … a light theme” line is intentionally unchanged until the code phase lands

## Design decisions by user

- Light mode is full parity with the dark spread, not a second design; same roles, swapped values
- Directly stacked content must always differ: a white card carries near-black text, never same-on-same
- The code phase must follow this palette exactly

# Update 2026-12-01, session (margin frame is now the scroller boundary)

Replaced the per-element margin hacks with a real frame: the page host is inset by the display margins and everything scrollable lives inside it, so no row can scroll into the bottom band (106+ unit tests, 11 e2e, build all green).

## Touches concepts

- Frame at the shell level, not padding inside `ion-content`: `app-tabs`, `app-list` (standalone only) and `app-settings` are flex columns with `height:100%; box-sizing:border-box; padding: var(--app-margin-top) 0 var(--app-margin-bottom)` and the ink `--app-bg` background. The scroller is a flex child, so its viewport ends at the frame, not at the screen edge.
- Ionic quirk: `ion-tabs` is `position:absolute; inset:0` in its shadow `:host`, which fills the *padding box* and would put content back in the band. It is overridden to `position: relative; flex: 1; min-height: 0` so it becomes a normal flex child of the padded frame.
- `ListPage` serves both the tab views and `/list/:id`; a host class `standalone` (bound from `standalone()`) applies the host inset only off the tabs.
- Safe-area handling stays inside the frame (tab bar height/padding formula and the non-tab footer inset are untouched), so the band may read as margin + system inset.

## Touches files

- `src/app/pages/tabs/tabs.page.scss` — host is the frame, `ion-tabs` becomes a flex child, tab bar `margin-bottom` removed
- `src/app/pages/list/list.page.scss` — host flex column + `:host(.standalone)` inset; header top padding removed; `--padding-bottom` back to 12px; composer/batch bar no longer add the margin
- `src/app/pages/list/list.page.ts` — `host: { '[class.standalone]': 'standalone()' }` and `standalone = computed(() => !this.isTabView())`
- `src/app/pages/lists/lists.page.scss` — host flex column; toolbar top padding and content bottom margin removed
- `src/app/pages/settings/settings.page.scss` — host is always the frame; toolbar top padding and content bottom margin removed
- `e2e/settings.spec.ts` — the 48px test now asserts host paddings (48/48), tab bar `margin-bottom: 0`, the bar bottom at `viewport - 48`, the scroller bottom above the bar/composer, a `document.elementFromPoint` hit in the band returning the page host (after scrolling to the end), the standalone class and the collapsed 0/0 frame; settings persistence/reset checks kept

## Design decisions by user

- The bottom display margin is the boundary of the scroll area: nothing scrollable may appear below the band, and the ink paints edge to edge outside the frame
- One 48px band top and bottom at 48/48, and no visible change at 0/0

# Update 2026-12-01, session 20 (SAF duplicate, map defaults, margin frame, FigCraft settings screens)

Added a regular JSON duplicate via Android SAF, map defaults in Settings, a whole-shell margin frame, and the Settings screens in the FigCraft spread — all verified green (106 unit tests, 11 e2e, build, APK 7.7 MB with BackupPlugin compiled).

## Touches concepts

- Regular duplicate, not a backup: the user picks a folder once (SAF persisted grant), the app overwrites one `dirks-todo-data.json`, auto-exports at most once per 24 h on open, and exports on demand. Restore replaces only a completely empty store; otherwise it merges additively (union by id, local wins, nothing deleted) and reports added counts.
- Map defaults: geofence radius (100/200/500/1000 m) and arrive/leave are settings applied to a new place; search stays Nominatim/OSM.
- Margin frame: `--app-margin-top` insets headers, the tab bar floats above the bottom band via `margin-bottom`, the composer/batch bar adds the margin only on non-tab routes; ink stays edge-to-edge. Confirmed numerically at 48/48.
- FigCraft is the editable design source for the settings window: two new screens so the user can alter the design directly.

## Touches files

- `src/app/core/backup.service.ts`, `native-backup.ts`, `BackupPlugin.java`, `MainActivity.java` — serialize/parse, additive merge, restore rules, SAF picker/write/read, plugin registration
- `src/app/core/settings.service.ts` — `mapDefaultRadius`, `mapDefaultTrigger` with sanitization; `location-picker` seeds from settings
- `src/app/pages/settings/*` — Map section, Backup panel (folder, last export, export, restore/merge confirmation), honest unsupported state
- `src/app/pages/tabs/tabs.page.scss`, `src/app/pages/list/list.page.scss` — margin frame
- `design/dirks-todo-screen-basis.figcraft` — `10 Settings`, `11 Settings · data`, background extended; exports `docs/reference/10-settings.png`, `11-settings-data.png`, `00-overview.png`
- `e2e/settings.spec.ts` — new spec (navigation, margin stepper persistence, map radius, web backup state, 48/48 frame assertions)

## Design decisions by user

- SAF folder + daily auto-export; restore only when all data is missing, offer additive reconcile otherwise
- Map section controls default radius and default trigger
- The whole shell (tab bar, composer, batch bar) sits inside the margin frame
- The FigCraft spread must include the Settings window so the user can edit it themselves

# Update 2026-12-01, session (settings map + backup UI, outer margin frame)

Settings now carries the map defaults and the honest backup panel, and the display margins render as a real outer frame around the tab bar and the composer band.

## Touches concepts

- Map defaults as settings, not list/task behaviour: radius (100/200/500/1000 m, default 200) and arrive/leave (default arrive), applied only when a new place is picked; `task().place` still wins when editing
- Backup UI against the service contract only (no native work here): unsupported note, choose folder, export, restore/merge confirmation via AlertController, all copy honest about duplicate-not-sync and additive merge
- Margin frame: Android edge-to-edge cannot shrink the window, so ink paints edge to edge and the tab bar floats above a `--app-margin-bottom` band; the non-tab list footer owns the band itself

## Touches files

- `src/app/core/settings.service.ts|spec` — `mapDefaultRadius`, `mapDefaultTrigger`, `MAP_RADIUS_CHOICES`, `MAP_RADIUS_DEFAULT`, sanitize (radius clamped to the offered set, trigger coerced)
- `src/app/components/location-picker/location-picker.component.ts` — new place starts from `SettingsService` radius/trigger; existing `place` untouched
- `src/app/pages/settings/settings.page.ts|html|scss|spec` — Map section (`map-heading`) and Backup section (`backup-heading`), exported `restorePrompt()` copy helper, `storeEmpty` computed from `TaskStore`, `formatStamp` for `lastExport`
- `src/app/pages/tabs/tabs.page.scss` — `:host` ink background, `.tab-bar { margin-bottom: var(--app-margin-bottom) }`
- `src/app/pages/list/list.page.scss` — composer/batch footers add the bottom margin only without `.with-tabs`

## Design decisions by user

- Two independent loops: recurrence never creates a reminder, a reminder never needs recurrence; likewise the map defaults only prefill a new place
- Margins are an outer frame, never a shrunken window: tab bar and composer sit inside the band, ink fills the rest
- Full-screen surfaces (orbit, detail, location picker) stay immersive and ignore the display margins

# Update 2026-12-01, session (backup JSON DUP subagent)

Added an honest single-file JSON DUP of app data: SAF folder picker, daily overwrite of `dirks-todo-data.json`, full restore into an empty store and additive merge otherwise.

## Touches concepts

- Android Storage Access Framework: `ACTION_OPEN_DOCUMENT_TREE`, persisted tree URI in SharedPreferences, child-document create/truncate/read in one folder (no manifest storage permission)
- Backup format `dirkstodo.backup.v1`, payload version 2, tasks keep `history`, `place`, `reminderLeadMinutes`
- Restore only replaces a store with zero lists and zero tasks; any other store gets an additive union by id where local entries win and nothing is deleted
- Daily auto export on app open, at most once per 24 h, guarded so it never throws; web reports `unsupported`

## Touches files

- `src/app/core/backup.service.ts` — signals/API from the contract, `serializeState`, `parseBackup`, `mergeAdditive` (re-exported from the store), restore/export/auto-export logic, localStorage record under `dirkstodo.backup.v1`
- `src/app/core/backup.service.spec.ts` — 20 tests for serialization, parsing, additive merge and web no-op behaviour
- `src/app/core/native-backup.ts` — `registerPlugin('Backup')` bridge and result types
- `src/app/core/task-store.service.ts` — public `replaceState`, `mergeState`, shared `mergeAdditive`
- `src/app/app.component.ts` — `backup.init()` then fire-and-forget `autoExportIfDue()` in startup
- `android/app/src/main/java/app/dirkstodo/BackupPlugin.java` — `pickFolder`, `writeBackup`, `readBackup`, `hasFolder`, `forgetFolder`
- `android/app/src/main/java/app/dirkstodo/MainActivity.java` — registers `BackupPlugin`

## Design decisions by user

- Backup is a durable overwrite, not a history; the folder is chosen once and reused
- Restore must never remove local data; merging is additive and existing entries win
- The Settings agent renders the Backup UI from the service contract, so pages/settings files were not touched


# Update 2026-12-01, session 19 (milestone verified: feature wave integrated and shipped to APK)

Integrated the whole feature wave into the list surface and verified it end to end: lint, 86 unit tests, 6/6 e2e, production build and the Android debug APK (7.7 MB) all green.

## Touches concepts

- Row tap opens the task detail editor, the pencil opens the orbit; completing from the detail mirrors the orbit (close on plain tasks, stay open on recurring with the "Done · next" chip)
- Place reminders: the orbit/detail place action now opens the Leaflet map picker; saving writes `place` plus the legacy `reminderLocation` text so the row meta stays readable
- E2e selector migration from inline rows to `app-task-row` internals (`.task-row.selected`, `app-task-row .title`)
- Playwright screenshot capture rewrote the row/list surfaces only; orbit and clock captures stayed byte-identical

## Touches files

- `src/app/pages/list/list.page.ts|html|scss` — row swap, detail/place modals, feedback wiring, margin vars, dead styles removed
- `e2e/app.spec.ts` — selectors moved to the new row component
- `docs/screenshots/` — 01-today, 02-planned, 03-lists, 04-list-shopping, 07-multi-select recaptured
- `android/app/build/outputs/apk/debug/app-debug.apk` — built via `scripts/build-android.sh`

## Design decisions by user

- Swap to `app-task-row` but keep the FigCraft surroundings (group labels, completed section, composer, batch bar) intact
- The map picker fully replaces the place text alert
- Full verification including the Android APK, not just web checks

# Update 2026-12-01, session (list page review fixes)

Review fixes on the list page: removed the two dead row methods, made detail completion close the editor for non-repeating tasks like the orbit, and made the completion-note timer clear all chips instead of cancelling a pending clear.

## Touches concepts

- Detail completion mirrors `completeFromOrbit`: stay open on a recurring task, close on a plain one
- One shared ~5 s window for the "Done · next" chips — a second completion restarts it, on fire everything clears together
- Dead-code removal only where the v2 rows left no callers

## Touches files

- `src/app/pages/list/list.page.ts` — removed `toggleDone` and `onRowClick` (no template callers since the row swap; batch complete uses the store directly and stays); `onDetailComplete` now calls `closeDetail()` when `!task.repeat`; `scheduleNoteClear` takes no id and sets `completionNotes` to `{}` on fire

# Update 2026-12-01, session 19 (feature wave docs)

Updated the project docs to record the landed feature wave — redesigned rows, the task detail editor, the settings page, the Leaflet/OSM location picker, feedback and brand — and moved native geofence arming into M3 as the explicit pending next work.

## Touches concepts

- Documentation status only; no app source touched (ng build green, 86 unit tests green)
- Status recorded for: redesigned task rows with the ring/tick completion animation, the full-screen detail editor, the settings page (margins, access/permissions, reminder defaults, feedback, reset), the Leaflet/OSM location picker (capture side), NativeAccess permission status, feedback sound/haptics and the brand marks
- Honest open-item model: places are captured on the task, but the OS geofence registration is pending and stays flagged in M3

## Touches files

- `README.md` — "What works" extended (rows, detail editor, settings, location picker, feedback, brand, store v2) and "Still open" now leads with native geofence arning; "Layout" adds the settings page and the new components
- `ROADMAP.md` — "Current state" paragraph, M1 checklist additions (rows, detail editor, settings, access, location picker, feedback, brand), M2 permission/channel items marked, M3 capture-vs-arming note, gap-analysis rows (Shell, Task detail, Schedule, Reminders, Location, Data, Settings, Quality), already-implemented list, data-model migration note and architecture-gap updates
- `AGENTS.md` — implementation status (working now / still open) and the design-basis status line
- `.agents/exchange.md` — this entry

## Design decisions by user

- List name/emoji/colour identity stays user-defined; behaviour is never inferred from a list name
- Row tap opens the detail editor; the pencil is the explicit orbit entry
- The map picker replaces the place alert; capture exists, native fence arming follows
- Display margins are separate top/bottom values in 4px steps
- Completion sound/haptics are toggles in Settings


# Update 2026-12-01, session (list page wiring subagent)

Wired the list page to the v2 row/detail/location-picker components: `app-task-row` replaced the inline row markup, and the task detail and place picker now open as full-screen modals.

## Touches concepts

- Page-owned orchestration around presentational components (row/detail/picker stay store-free; the page persists and cues)
- `placeId`/`placeTask` signal pair replaces the orbit-or-detail derived place task, kept consistent with `placeOpen`
- Transient "Done · next <date>" completion note with a ~5 s clear timeout cleared in `ngOnDestroy`
- Settings-driven screen margins (`--app-margin-top` on the toolbar, `--app-margin-bottom` folded into `--padding-bottom`)
- Feedback cues stay on the page: `complete` on the row check, `success` after a place save

## Touches files

- `src/app/pages/list/list.page.ts` — added `openPlacePicker`, `onPlaceSave`, `onPlaceRemove`, `onPlaceDismiss`, `onDetailSave`, `onDetailComplete`, `onDetailDelete`, `completionNoteFor`, `scheduleNoteClear`, `ngOnDestroy`; orbit `'place'` case now opens the location picker; deleted the `editPlace` alert; removed `hasMeta`/`dueMeta`/`reminderMeta` and the `formatDateTime` import
- `src/app/pages/list/list.page.html` — row loop now renders `<app-task-row>`; new detail and place-picker `ion-modal`s next to the orbit modal; FigCraft surroundings (group labels, completed section, composer, batch bar) untouched
- `src/app/pages/list/list.page.scss` — margin variables, `.tasks` gap 8→10 px, removed the dead `.task/.check/.task-body/.task-title/.task-meta/.meta/.row-btn` styles, reduced-motion block trimmed, full-screen modal rules shared with `.detail-modal`/`.place-modal`

## Verification

- `npx prettier --write src/app/pages/list/*` and one `npx ng build` pass (pre-existing leaflet CommonJS warning only)
- Not committed; no files outside `src/app/pages/list/*` changed

# Update 2026-12-01, session 21 (lists tab subagent)

Redesigned the Lists tab as the agreed hybrid: FigCraft 09 row styling with the smart entries kept, plus a settings gear, a "this week" summary and a tip card.

## Touches concepts

- Lists tab only (`src/app/pages/lists/*`); no store, route or model changes
- Header margin variables (`--app-margin-top` on the toolbar, `--app-margin-bottom` folded into `--padding-bottom`)
- Week summary computed from `store.completedEntries()` filtered to `completedAt >= Date.now() - 7*86400000` (open tasks never counted)
- New-list modal restyled to the tokens and re-shaped into a bottom panel with an explicitly sized wrapper so it still scrolls when the viewport is short (keyboard)

## Touches files

- `src/app/pages/lists/lists.page.ts` — added `settingsOutline`, `bulbOutline`, `checkmarkCircle` icons; new `completedThisWeek` and `weekHint` computed signals; `listsLabel` now `<n> lists · local first`
- `src/app/pages/lists/lists.page.html` — header kicker `LISTS · <n> OPEN TASKS`, two round buttons (`.round-btn.gear` → `/settings`, `.round-btn.add-list` → modal), My Day card, smart rows, Lists section with count, list rows with `<n> open`, new-list row, week card, tip card, footer with `assets/brand/mark.svg`, modal wrapped in `.sheet` > `.sheet-panel`
- `src/app/pages/lists/lists.page.scss` — full restyle to the tokens; no Ionic blues, no myday gradient

## Class names for e2e (kept / changed)

- Kept: `.app-header`, `.title-wrap`, `.kicker`, `.subtitle`, `.lists-content`, `.myday-card`, `.myday-copy`, `.smart-row`, `.smart-icon`, `.label`, `.hint`, `.count`, `.chevron`, `.section-head`, `.lists`, `.list-card`, `.list-emoji`, `.list-name`, `.empty`, `.new-list`, `.sheet`, `.sheet-label`, `.sheet-actions`, `.ghost`, `.primary`, `.text-field`, `.emoji-choice`, `.color-choice`, `.add-list`
- New: `.page`, `.round-btn` (with `.gear` / `.add-list`), `.list-copy`, `.list-meta`, `.section-count`, `.new-list-tile`, `.week-card`, `.week-icon`, `.week-copy`, `.week-title`, `.week-hint`, `.tip-card`, `.tip-icon`, `.page-footer`, `.footer-note`, `.footer-brand`, `.brand-mark`, `.new-list-modal`, `.sheet-panel`, `.sheet-hint`
- Removed: `.list-count` (the per-list count moved into `.list-meta` as `<n> open`); `.myday-card` no longer has a gradient
- `.list-card` is still the only thing matching that selector (3 rows for the seed), so `.list-card:visible` counts stay valid

## Design decisions by user

- Hybrid: keep smart lists (My Day featured, Important + All tasks compact) but style lists as FigCraft rows with the user-defined emoji, not letters
- Lists header gets a settings gear next to the mint add button
- "This week" counts completed occurrences only; tip card names the pencil/orbit so editing is discoverable

# Update 2026-12-01, session 20 (location picker subagent)

Built the place-reminder surface as standalone pieces: a Nominatim geocoding service and a full-screen `app-location-picker` component that emits a `Place`.

## Touches concepts

- OpenStreetMap Nominatim search/reverse (jsonv2, address details, `Accept-Language`, best-effort failures)
- Leaflet map with a divIcon pin (no Leaflet image assets) and a geofence radius circle
- Debounced search (450 ms, min 3 chars) and debounced reverse geocoding (only names the pin when the user has not typed a name)
- Foreground-only location: no prompt on open, `Use my location` asks explicitly, denied shows an inline `Fix in Settings` hint
- Component stays presentational: no `TaskStore`, only `save`/`remove`/`dismiss` outputs

## Touches files

- `src/app/core/geocoding.service.ts` + `.spec.ts` — new `GeocodingService.search/reverse`, exported `PlaceSearchResult`, `mapNominatimFeature()` mapper, `GEOCODING_MIN_LENGTH`
- `src/app/components/location-picker/location-picker.component.ts|.html|.scss` — new standalone component `app-location-picker` (`task: input.required<Task>`, `accent: input<string>` default `#5fd3a8`; `save: output<Place>`, `remove: output<void>`, `dismiss: output<void>`)
- `src/app/components/location-picker/place-draft.ts` — pure helpers: `RADIUS_*`, `DEFAULT_CENTER`/`ZOOM`, `clampRadius`, `formatRadius`, `buildPlace`
- `src/app/components/location-picker/location-picker.component.spec.ts` — radius/label/save-gate tests only (no Leaflet rendering)
- `angular.json` — `node_modules/leaflet/dist/leaflet.css` added to `styles` (only allowed edit there)

## Design decisions by user

- Bottom card carries name, muted address, `Arrive`/`Leave`, radius chips 100 m/200 m/500 m/1 km plus a 50–2000 m slider, the delay note, and `Remove`/`Cancel`/`Save`.
- Save stays disabled until there is a pin and a non-empty name; `Remove` only shows when the task already has a place.
- `Use my location` may drop a pin when none exists yet (recentre-only when one does). Declared deviation, see the hand-off report.

## Verification

- `npx prettier --write` on every touched file, `npx eslint` clean on the new paths
- `npx ng test` on `src/app/core/**` + `src/app/components/**`: 79 passed
- `npx ng build` passes once; `src/app/pages/settings/settings.page.spec.ts` has a pre-existing type error (`string | AlertButton`) unrelated to this work

# Update 2026-12-01, session task-row + task-detail

Built the two presentational task components for the list-page rewrite: a compact task row with a one-line meta and completion animation, and a full-screen task detail editor.

## Touches concepts

- Presentational components only: `TaskRowComponent` and `TaskDetailComponent` inject neither the store nor `FeedbackService`; the page keeps data and cues.
- Row meta model: due/overdue date → My Day → list origin → repeat icon → time reminder → place, joined as one `·` line (only one full date; the Planned view keeps only the time because the group header owns the date).
- Completion animation is local: SVG ring fill + tick, 420 ms timer, `.completing` styling, immediate emit when undoing or under `prefers-reduced-motion`, timer cleared in `ngOnDestroy`.
- `completionNote` is the visible receipt for recurring completion; the page supplies the text.
- Detail editor keeps draft `title`/`notes` in `linkedSignal` (reset per task) and emits `Partial<Task>`; no browser dialogs.
- Output named `select` is aliased exactly to the required contract, with an eslint-disable for `no-output-native`.

## Touches files

- `src/app/components/task-row/task-row.component.{ts,html,scss,spec.ts}` — new row component, `relativeDayLower` helper, `COMPLETE_ANIMATION_MS`
- `src/app/components/task-detail/task-detail.component.{ts,html,scss,spec.ts}` — new full-screen detail editor with summary computed signals
- No changes to `pages/list`, `pages/lists`, `pages/settings`, `app.routes.ts`, `models.ts` or `package.json`

## Design decisions by user

- Row geometry: 66px min height, 16px radius, `#171B22` surface, 1px `rgba(255,255,255,.075)` border; leading 24px hollow ring (1.5px `#8994A5`, accent when selected/completing), 14.5px medium title, 10.5px coloured meta, trailing 30x30 select square and mint-tinted 30x30 pencil.
- Meta priority is fixed: overdue rose with a short date, then due date (+time), My Day outside Today, list origin with a lowercase relative day, repeat icon, reminder time, place name.
- The detail editor is a full screen (close, TASK kicker, Details, Done) with metadata rows that emit their own actions, plus More options and a destructive Delete task row.


# Update 2026-12-01, session 19

Landed the shared foundation for the feature pass: place/lead-time model, settings, feedback, permission bridge, v2 state migration, notification channels and the `/settings` route stub.

## Touches concepts

- Geofenced places as first-class task data (`Place`, `PlaceTrigger`) next to the legacy `reminderLocation` text
- Per-task reminder lead time in minutes
- App settings persisted in `dirkstodo.settings.v1` and applied as CSS custom properties
- Capability reporting (notifications, exact alarms, background location) without hard dependencies
- Synthesised completion feedback (Web Audio tick) and light haptics, both opt-out
- Two Android notification channels so sound/vibration are a user choice
- Store state version 2 with tolerant migration under the unchanged key `dirkstodo.state.v1`

## Touches files

- `src/app/core/models.ts` — `PlaceTrigger`, `Place`, `Task.place`, `Task.reminderLeadMinutes`; `reminderLocation` kept
- `src/app/core/settings.service.ts` + `.spec.ts` — new `AppSettings`, `SettingsService`, defaults/clamp/sanitise helpers
- `src/app/core/feedback.service.ts` — new `FeedbackService` (`complete/select/success/preview`)
- `src/app/core/native-access.ts` — new `NativeAccess` plugin registration, `NativeAccessStatus`, `statusOrDefaults()`
- `src/app/core/permissions.service.ts` — new `PermissionsService` signals + request/open methods
- `src/app/core/state-migration.ts` + `.spec.ts` — new `migrateState`, `StoreState {version, lists, tasks}`
- `src/app/core/task-store.service.ts` — loads through `migrateState`, seeds v2, `NewTaskOptions.place`/`reminderLeadMinutes`
- `src/app/core/reminder.service.ts` — `init()` channels, `syncAll()`, lead time, place-aware body, `channelForSettings()`
- `src/app/app.component.ts` — injects settings/permissions/reminders, fire-and-forget `init()` + `refresh()`
- `src/app/app.routes.ts` — `/settings` route
- `src/app/pages/settings/*` — stub page (heading only)
- `src/theme/variables.scss` — `--app-margin-top/-bottom: 0px` defaults
- `package.json` — added `leaflet`, `@types/leaflet`, `@capacitor/geolocation`

## Design decisions by user

- Settings owns display margins (0–48px, steps of 4), sound, haptics, notification sound/vibration and the default reminder lead.
- Completion animation, sound and haptics are toggleable; sound is synthesised, not an asset.
- Place reminders store a real place with arrive/leave; legacy free text is not auto-converted.
- Exact alarms and background location are best effort and never block task edits.

## Verification

- `npm run test:unit` — 42 tests pass (new settings and migration specs)
- `npx ng build` passes
- `npm run lint` passes

## Open for the UI agents

- Ion components must be imported from `@ionic/angular`, not `@ionic/angular/standalone` (the subpath is not in the package exports and breaks `imports` resolution).
- The Android `NativeAccess` implementation and geofence arming are still to be written.

# Update 2026-12-01, session 18

Compared the FigCraft basis, roadmap and live app, then agreed the next implementation slice with the user.

## Touches concepts

- Gap analysis: row geometry/typography, header colour and overflow, Lists information architecture, dedicated schedule/reminder/repeat/location screens, missing location map, edit affordance, recurring completion feedback, missing identity and settings.
- User decisions: named blocks + high-impact alignment; hybrid Lists (FigCraft styling, smart entries kept); row tap opens a detail editor while the pencil keeps the orbit; map UI + OSM search + stored place + permission status; orbit-check logo; animation + haptic + soft sound with toggles.
- Shared foundations planned: `AppSettings`, `Place`, `SettingsService`, feedback service, route `/settings`.

## Touches files

- `.agents/exchange.md` — this update.
- `ROADMAP.md`, `README.md`, `AGENTS.md` — to follow with the implemented slice.

## Design decisions by user

- Scope is the named blocks plus high-impact visual alignment; the month grid and dedicated Schedule/Reminder/Repeat screens are staged for later.
- Lists keeps smart entries but adopts FigCraft list-row styling, weekly-completed and local-first cards.
- A task row tap opens a real detail editor; the pencil is the explicit orbit entry.
- Location: OSM map, place search, radius, arrive/leave, stored place and real permission status; native geofence arming follows.
- Logo: mint orbit-check mark, usable as app icon, splash and in-app brand.
- Completion: ring fill/spring animation, haptic and soft synthesised tick; recurring tasks show "Done · next <date>"; all toggleable in Settings.


# Update 2026-12-01, session 17

Corrected the category model: no list types, user-defined names, and recurrence/reminders independent and opt-in.

## Touches concepts

- The two anchors as usage patterns, not list taxonomies
- Recurrence standalone: "every second day" works without a reminder
- Reminders as explicit per-task opt-ins, never mandatory
- User-defined list names/emoji/colours; no behaviour inferred from a name

## Touches files

- `AGENTS.md` — product focus rewritten: user-defined lists, no name-derived behaviour, recurrence/reminder independence
- `ROADMAP.md` — scope, decisions, data model and open question corrected; no `TaskList.focus` enum
- `src/app/core/task-store.service.spec.ts` — tests for repeat without a reminder, a reminder without recurrence, and free-form renameable list names

## Design decisions by user

- "Every second day" recurrence is important on its own, without a reminder.
- Reminders are opt-in per task and never mandatory.
- List names are fully customizable; no fixed Shopping/Medicine names.

## Verification

- `npm run test:unit` — 32 tests pass
- `npm run lint` passes

## Open

- Whether lists should offer optional, user-chosen defaults without becoming a fixed type
- M2 reminder lead time/reliability; M3 place geofences

# Update 2026-12-01, session 16

Recorded the category-focused product intent (shopping = place, medicine = recurrence) and fixed recurring reminders being dropped when a task advances.

## Touches concepts

- Lists as focus categories, not generic buckets
- Recurrence anchors: reminder lead time or clock time carried to the next occurrence
- Product prioritisation: the two anchor loops outrank generic task parity

## Touches files

- `AGENTS.md` — new “Product focus: categories with different jobs” section
- `ROADMAP.md` — Categories in the scope summary and decisions; M2 recurring-reminder item done; `TaskList.focus` data-model sketch; category-focus open question
- `src/app/core/recurrence.ts` — `advanceReminder`
- `src/app/core/task-store.service.ts` — completing a repeating task carries its reminder to the next due date instead of clearing it
- `src/app/core/recurrence.spec.ts`, `src/app/core/task-store.service.spec.ts` — lead-time, clock-time and store tests

## Design decisions by user

- Lists are focus categories with different jobs, not just buckets.
- Shopping is place-led: remind when entering or being near the store.
- Medicine is recurrence-led: for example every second day regardless of weekday, with reminders per occurrence.
- Generic task parity is secondary to these two loops.

## Verification

- `npm run test:unit` — 29 tests pass
- `npm run lint` passes

## Open

- Whether lists should carry an explicit focus (general/shopping/medicine) and which defaults that sets
- Shopping place reminders still need M3 (map, geofence)
- Today currently shows My Day + overdue; decide whether a due-today recurring medicine task should appear there without being added to My Day

# Update 2026-12-01, session 15

Implemented the M1 three-tab shell: Today is My Day + overdue, Planned groups dated tasks by day, and Lists returns with the design header.

## Touches concepts

- Ionic `ion-tabs` with one preserved router outlet per tab
- Today/Planned reuse the task board via static route data instead of forked screens
- Store board queries (`todayTasks`, `plannedTasks`, `completedToday`) and an optional list filter on completed history
- Smart-list reconciliation (Planned leaves `SMART_LISTS`; My Day is a card that opens Today)
- Compatibility redirects for `/list/myday` and `/list/planned`
- Date-independent unit tests and tab-state e2e

## Touches files

- `src/app/pages/tabs/` (new) — tab bar and `TabsPage`
- `src/app/app.routes.ts` — `/tabs/{today,planned,lists}`, root and legacy redirects
- `src/app/core/models.ts` — `SmartListId`/`SMART_LISTS` without Planned
- `src/app/core/task-store.service.ts` — Today/Planned/completed-today queries and `openTaskCount`
- `src/app/core/date.util.ts` — `formatShortDate`
- `src/app/pages/list/*` — Today/Planned views, date groups, cross-list origin, Today composer target, tab-aware footer, no back button on tabs
- `src/app/pages/lists/*` — new header, My Day feature card, Important/All tasks cards, no Planned card, no duplicate add button
- `src/app/components/task-orbit/task-orbit.component.spec.ts` — removed a wall-clock dependency
- `src/app/core/task-store.service.spec.ts` — three board-query tests
- `e2e/app.spec.ts`, `e2e/screens.spec.ts` — tab flows, Today/Planned semantics, tab state, new captures
- `docs/screenshots/` — renumbered 01-today … 07-multi-select
- `README.md`, `ROADMAP.md`, `AGENTS.md` — status and M1 checklist

## Design decisions by user

None new this session. The implementation follows the existing 2026-12-01 scope: Today = My Day + overdue, three tabs, Important/All tasks stay cards, Planned replaces the Planned smart list.

## Agent working decisions (open to revision)

- Today includes a collapsed Completed section limited to occurrences finished today
- The Today composer adds to the first custom list with `myDay: true`; the row shows the origin list
- Overdue tasks sort before undated My Day tasks in Today
- Planned is a day-grouped agenda until M4 adds the month grid
- A list's back button returns to `/tabs/lists`

## Verification

- `npx ng build` passes
- `npm run test:unit` — 25 tests pass
- `npx playwright test` — 6 tests pass (tab navigation, add/select/orbit, Today/Planned, tab-state preservation, screenshots)
- `npm run lint` passes (eslint, e2e typecheck, prettier)
- `./scripts/build-android.sh` rebuilt the debug APK (4.7 MB)
- API 36 emulator: installed and launched the APK; checked all three tabs, the Planned date groups, inline add in Today (lands in the first list as My Day), the detail list without tabs, and back returning to Lists

## Still open

- M1: haptics, hardware back, keyboard-aware composer
- M4: Planned month grid and selected-day agenda
- The usual M2/M3/M5–M8 work

# Update 2026-12-01, session 14

Added a full feature-gap analysis to the roadmap and recorded the user’s in/out-of-scope decisions.

## Touches concepts

- Scope triage for a local-first Android task app
- Gap analysis across shell, task model, schedule, reminders, location,
  calendar, widgets, data, settings, search and theming
- Architecture gaps: widget data bridge, notification reliability, map
  provider, schema migration, light-theme tokens

## Touches files

- `ROADMAP.md` — new scope summary, updated M1–M7, new M8, gap-analysis table,
  data-model additions, architecture gaps, explicit out-of-scope list, open
  questions
- `AGENTS.md` — Today/smart-list semantics, Android-only, scope guardrails
- `README.md` — current direction and still-open list
- `.agents/exchange.md` — this entry

## Decisions recorded

- Today = My Day + overdue (not the reference agenda mix)
- Tabs + filters; Planned tab replaces the Planned smart list; My Day card is
  a shortcut to Today
- Android only, phone portrait; light theme in, tablet/landscape out
- Subtasks and tags in; priority levels and attachments out
- Search and manual JSON backup in; trash/undo and manual task order out;
  list reordering remains
- Reminder lead time in; notification actions, quiet hours, repeat end/count
  and per-occurrence edits out
- Full map + place search + native geofence; no live-location service
- Local calendar only; no device-calendar sync
- Widgets: small + medium; local-first data only, no cloud/accounts/sharing

## Verification

- Documentation-only change; no app code or tests changed
- The roadmap now has one authoritative scope summary and one out-of-scope list

## Still open

- Map provider/geocoder, widget data bridge, My Day rollover, Today completed
  section, reminder lead-time presets, task-detail surface, search entry point,
  light-theme tokens, backup import semantics, exact-alarm fallback

# Update 2026-12-01, session 13

Reassessed the environment request: KVM and the Android emulator now work, so the long-standing device-testing blocker is resolved.

## Touches concepts

- Environment reassessment under the new dependency-request policy
- Android SDK/emulator setup (sdkmanager, AVD, headless KVM)
- On-device verification of the v2 shell
- Dark window theming for status and navigation bars

## Touches files

- `.exchange/request.md` — rewritten from a blocker list to current status
- `.agents/local.md` — emulator recipe, new cgroup limits, remaining checks
- `android/app/src/main/res/values/styles.xml` — forced dark window, status
  and navigation bars with light icons
- `ROADMAP.md`, `README.md`, `AGENTS.md` — environment table and device wording

## Verification

- `/dev/kvm` present and accessible; 8 GiB / 6 cores / 1024 pids measured
- Installed emulator 37.3.10 + `system-images;android-36;google_apis;x86_64`
- Created `dirks-todo-api36` (Pixel 7, Android 16); booted headless in ~48 s
- Installed `app-debug.apk`, launched it and checked lists, v2 rows and the
  orbit on-device with screenshots
- `npm run lint`, 22 unit tests and 5 Playwright tests still pass
- Debug APK rebuilt after the theme change

## Still open

- Time notification delivery, exact-alarm status and geofence enter/leave on
  the emulator (and a physical phone for battery/OEM behaviour)
- The three-tab shell and other M1/M2 work
- `isolate-dependency` is absent from the base image; no package request can
  be made until the host rebuilds it. No apt package is currently needed.

## Design decisions by user

- Force the dark-first palette at the Android window level, not only in CSS
- Keep device verification headless (`-no-window -no-audio`) so the missing
  audio/X11 libraries do not block UI checks

# Update 2026-11-30, session 12

Implemented the M1 v2 task shell: single-line composer, select/edit rows, the full-screen orbit and the multi-select batch bar.

## Touches concepts

- Task-first interaction model v2 (rows, orbit, batch actions)
- Pure selection state and presentational orbit component
- Wiring orbit actions to the existing store, recurrence and reminder services
- Empty states and reduced-motion support

## Touches files

- `src/app/pages/list/list.page.{ts,html,scss}` — composer without chips, v2
  rows, selection header, batch footer, orbit host, pickers and dialogs
- `src/app/components/task-orbit/` — new orbit component (eight actions,
  centre task pill, meta line, close) plus unit spec
- `src/app/core/selection.ts` + `selection.spec.ts` — pure selection helpers
- `src/app/core/date.util.ts` — `shortWeekday` for the due-date presets
- `e2e/app.spec.ts` — add, multi-select and orbit coverage (5 tests total)
- `e2e/screens.spec.ts`, `docs/screenshots/` — orbit and multi-select captures
- `README.md`, `ROADMAP.md`, `AGENTS.md`, `docs/screenshots/README.md`

## Verification

- `npm run build` and `npm run lint` pass
- `npm run test:unit` passes 22 tests (selection + orbit included)
- `npx playwright test` passes 5/5
- Debug APK rebuilt: `android/app/build/outputs/apk/debug/app-debug.apk` (4.4 MB)
- Screenshots: list rows, orbit, time picker, multi-select

## Still open

- Three-tab Today / Planned / Lists shell and tab state
- Haptics and hardware-back handling; the rest of M1 empty/reduced-motion work
  is in
- The merged schedule surface (M2), geofenced place reminders (M3), calendar
  (M4); `Place` currently stores text and says so
- Device verification still needs the user's phone

## Design decisions by user

- Use the approved v2 interaction: type the task first, options live on the
  row, edit opens the orbit, X leaves it, multi-select gets a batch bar
- Orbit actions must reuse the existing data model rather than introduce a
  parallel editor

# Update 2026-11-30, session 11

Added Playwright screenshot capture that only rewrites binary files when their bytes actually differ.

## Touches concepts

- E2E artifact generation and binary churn control
- Deterministic screenshots (frozen clock, animations disabled)

## Touches files

- `e2e/screens.spec.ts` — captures lists, list, editor and time picker
- `e2e/screenshot.helper.ts` — byte-exact compare; writes only on change
- `docs/screenshots/` — four current-app captures + README (not the FigCraft refs)
- `playwright.config.ts` — workers 2 to fit the 2-core container
- `AGENTS.md`, `README.md`, `ROADMAP.md`, `docs/reference/README.md`

## Verification

- `npx playwright test` passes 3/3
- Running the capture test twice left all mtimes unchanged
- Appending a byte to one PNG was detected and the file was restored
- `npm run lint` and unit tests pass

## Still open

- Expand e2e to the v2 interactions once M1 exists
- `docs/reference` remains the FigCraft design source; e2e does not overwrite it

## Design decisions by user

- E2E screenshots must be written under docs and only replaced when the image differs

# Update 2026-11-30, session 10

Rechecked the rebuilt environment: Playwright libraries/fonts are installed, the app builds, and only Android runtime testing remains blocked.

## Touches concepts

- Toolchain/package verification after a partial environment rebuild
- Playwright without the local sysroot

## Touches files

- `.exchange/request.md` — reduced to the Android runtime blocker plus optional Playwright extras
- `.agents/local.md` — current package/build state, removed the stale sysroot workaround
- `ROADMAP.md` — environment table updated

## Verification

- All required apt packages report installed; `ldd` on the Playwright shell has no missing libs
- `npx playwright test` passes 2/2 without `LD_LIBRARY_PATH` or `FONTCONFIG_FILE`
- Browser screenshot renders DejaVu Sans and Noto Color Emoji
- `npm run lint`, `npm run test:unit` (11 tests) and `scripts/build-android.sh` pass after the rebuild

## Still open

- No `/dev/kvm`, emulator, system image or attached phone: Android UI,
  notification, exact-alarm and geofence acceptance still needs a device
- Optional Playwright extras (`xvfb`, extra font packs) and build-tools 36 are
  not needed
- Implement M1

## Design decisions by user

- Environment was partially rebuilt; packages are installed by the host, but
  toolchain registration is still being fixed in the management environment

# Update 2026-11-30, session 9

Added a copy-paste host/toolchain request list for the remaining environment items.

## Touches concepts

- Environment handoff (root/apt, Playwright libraries, Android runtime)

## Touches files

- `.exchange/request.md` — Playwright package list + fonts, KVM/emulator/device, optional build-tools

## Verification

- Package names and state match the tested local sysroot from session 8

## Design decisions by user

- Keep the leftover requirements brief and copyable

# Update 2026-11-30, session 8

Added the roadmap and proved Playwright Chromium can run here with an unprivileged local sysroot.

## Touches concepts

- Milestone planning: M0 foundation through M7 hardening
- Browser runtime dependencies, local apt extraction, fontconfig
- Environment blockers: emulator/KVM and device verification

## Touches files

- `ROADMAP.md` — new milestone plan, environment table, risks and open questions
- `.agents/local.md` — Playwright dependency list, local sysroot procedure, font packages
- `AGENTS.md`, `README.md` — pointers to the roadmap

## Verification

- Installed Playwright Chromium and ran a real screenshot
- Downloaded 60 Ubuntu packages (~49 MB), extracted to
  `/tmp/opencode/chromium-root` (~207 MB), set `LD_LIBRARY_PATH` and
  `FONTCONFIG_FILE`
- `npx playwright test` passes: 2/2 tests
- Added DejaVu Sans and Noto Color Emoji to fix monospace fallback and emoji boxes

## Still open

- Host should install the Playwright libraries/fonts, or provide a mounted
  sysroot, so the workaround is not needed
- No Android emulator/KVM and no attached device; M2–M5 need a phone for
  acceptance
- Implement M1 (three tabs, row select/edit, orbit, batch bar)

## Design decisions by user

- Roadmap should be explicit about environment items needed, especially
  Playwright Chromium and whether packages such as libfontconfig are required

# Update 2026-11-30, session 7

Exported every screen to `docs/reference/` and documented the deterministic centring rule for implementation.

## Touches concepts

- Design handoff: flat references instead of FigCraft for subagents
- Design fidelity: FigCraft geometry vs deterministic text centring

## Touches files

- `docs/reference/*.png` — overview, foundations and nine screen exports at 780×1688
- `docs/reference/README.md` — index, source frames, fidelity rules
- `AGENTS.md` — design fidelity section with the centring rule
- `README.md` — pointer to the reference folder
- `design/dirks-todo-screen-basis.figcraft` — centred the schedule digital time group and re-exported

## Verification

- All PNGs checked for dimensions (780×1688 screens, 1600×3350 overview, 1800×1260 foundations)
- Schedule export visually checked after the digital-time fix

## Still open

- Implement the v2 screens in the app
- Decide on the geofencing plugin and permission/status screens

## Design decisions by user

- Write screen screenshots to `docs/reference/*.png` so agents need not read FigCraft
- FigCraft text placement is approximate; single-content boxes must be centred in both axes regardless of exact FigCraft coordinates

# Update 2026-11-30, session 6

Revised the background model: OS-scheduled reminders and native geofences replace any always-running app assumption; widgets are a companion only.

## Touches concepts

- Android background execution limits, Background Runner, foreground services
- Native geofencing vs location polling, permission and battery trade-offs
- Widgets as capture/visibility, not as background execution

## Touches files

- `AGENTS.md` — new "Background model" section
- No code or design-file changes this turn

## Verification

- Reviewed the Ionic blog, current and v5 Background Runner docs, the 2019
  dev.to BackgroundTask article and the Capawesome foreground-service docs
- Information is from the published limitations, not from a device run

## Still open

- Pick the geofencing implementation (small native plugin around
  `GeofencingClient` vs a maintained community plugin) and test it on a phone
- Design the background-location permission and armed/status states
- Decide whether a manual "I'm here" check-in is needed for denied permissions

## Design decisions by user

- Location reminders are the main background concern; widgets are only a
  potential workaround for the activity

# Update 2026-11-30, session 5

Reworked the analogue clock for tap-to-set radii and updated screen 3 of the design basis.

## Touches concepts

- Clock interaction: tap bands instead of drag momentum
- Design/code alignment for Schedule

## Touches files

- `design/dirks-todo-screen-basis.figcraft` — screen 3 now shows hour/minute tap rings, tip knobs and the no-drag hint; caption updated
- `design/preview-screens.png` — regenerated
- `src/app/components/time-clock/time-clock.component.ts` — pointer tap selects the hand by radius, snaps to the angle; drag tracking removed; rings, tips and hint added
- `AGENTS.md`, `README.md`

## Verification

- `npm run lint`, `npm run test:unit` (11 tests) and `ng build` pass
- Clock design re-rendered and reviewed at 390×844

## Still open

- Implement the rest of the v2 screens (orbit, row buttons, tabs, reminder/location, batch bar)
- Rebuild and re-handoff the APK after the clock change

## Design decisions by user

- Screen 1 good; 2 great; 3 needs tap radii; 4 reminder good; 5 great; repeat good; 7–9 nice
- Tapping a hand's ring should jump the hand to that angle; dragging implies momentum, which is wrong for settings

# Update 2026-11-30, session 4

Rebuilt the FigCraft screens around the task-first interaction: single-line composer, row select/edit buttons, and an orbital edit menu.

## Touches concepts

- Interaction redesign: row actions, orbital edit, multi-select, three-tab shell
- Dedicated schedule, reminder and geofenced location screens
- Design system page refreshed for the new components and principles

## Touches files

- `design/dirks-todo-screen-basis.figcraft` — `Screens` rebuilt to nine frames; `Foundations` task row, principles and next steps updated
- `design/preview-screens.png`, `design/preview-foundations.png` — regenerated previews
- `AGENTS.md`, `README.md` — v2 interaction model and implementation gap

## Verification

- FigCraft document saved; all nine screens rendered and reviewed in the spread
- Foundations page checked for overlap after the component refresh

## Still open

- Implement the orbit, row buttons, three tabs, schedule/reminder/location
  screens and batch bar in the Ionic app; the scaffold still has the older
  chip composer and sheets

## Design decisions by user

- Rebuild the screens in the same document; this is part of the implementation
- New task is only a line; options live on the row: marker, task, select, edit
- Edit opens a menu with the exit button top-right and circular options around it
- Few tabs; multi-select is expected

# Update 2026-11-30, session 3

Created the FigCraft screen design basis (six screens + a foundations page) and exported previews for review.

## Touches concepts

- Visual design system: colour tokens, type scale, spacing/radii, components
- Screen-level layout: lists overview, list view, task editor, schedule, repeat, calendar
- Design-to-code decisions (single Schedule sheet, calendar proposal, interval-first repeat)

## Touches files

- `design/dirks-todo-screen-basis.figcraft` — pages `Screens` (frames 390×844) and `Foundations`
- `design/preview-screens.png`, `design/preview-foundations.png` — flat previews
- `AGENTS.md`, `README.md` — design basis reference + decisions to implement

## Verification

- FigCraft document saved; page render and per-frame screenshots reviewed
- Preview exported at 2400px wide from the saved file

## Still open

- Carry the design into code: merge due date + time into one Schedule sheet,
  build the Planned calendar, align the composer chips with the design
- Geofenced reminders, background scheduler, drag reordering

## Design decisions by user

- Use FigCraft to establish the design basis per screen; the spread is for
  ironing out choices and taking ownership of the execution
- Report the file through the inspection endpoint on the first turn

# Update 2026-11-30, session 2

Scaffolded the Ionic 9 + Angular 22 + Capacitor 8 app, implemented the core task/list flow, and produced a working debug APK.

## Touches concepts

- Project scaffolding and Ionic/Angular standalone architecture
- Task model, local persistence (signals + localStorage)
- Recurrence engine ("every n days/weeks/months/years", weekday rules)
- Analogue clock time picker, due dates, reminders, local notifications
- Android build (Gradle/AGP/JDK/SDK) and toolchain detection

## Touches files

- `package.json`, `angular.json`, `ionic.config.json`, `capacitor.config.ts`, `.browserslistrc`
- `src/app/core/`: `models.ts`, `date.util.ts`, `recurrence.ts`, `task-store.service.ts`, `reminder.service.ts` and specs
- `src/app/pages/lists/`, `src/app/pages/list/`, `src/app/components/time-clock/`
- `src/app/app.routes.ts`, `src/global.scss`, `src/theme/variables.scss`, `src/index.html`
- `android/` (Capacitor project, app id `app.dirkstodo`, compile/target 36, min 24)
- `scripts/android-env.sh`, `scripts/build-android.sh`
- `README.md`, `AGENTS.md` (interpretation + status), `.agents/local.md`, `e2e/app.spec.ts`

## Verification

- `npm run lint` passes (eslint, e2e typecheck, prettier)
- `npm run test:unit` passes: 3 files, 11 tests (recurrence + store)
- `./scripts/build-android.sh` succeeds: `android/app/build/outputs/apk/debug/app-debug.apk`
- APK manifest verified: package `app.dirkstodo`, label "Dirks ToDo", POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM

## Still open

- Calendar view, geofenced location reminders, native background scheduler,
  drag reordering, app icon/splash, on-device verification
- No emulator/KVM and no browser libs in the container, so the APK is untested
  on a device here

## Design decisions by user

- The reference is Microsoft To Do, which was discontinued; use it as
  inspiration only, never one-to-one, especially for our own feature points
- Use recent software (recent Gradle/AGP are fine)
- Scaffold Ionic + Capacitor as far as possible
- Install what is needed under `/workspace`; flag integral Android toolchain gaps

# Update 2026-11-30, session 1

Rewrote the app outline in AGENTS.md from the reference screenshots and created the local Android environment notes.

## Touches concepts

- Reference UI/UX analysis (drawer, list, due date, reminder, recurrence)
- Local Android build environment (SDK, Java, npm, no emulator)

## Touches files

- `AGENTS.md`: replaced the "Reference locally" section with "App outline from the reference screenshots", derived from the 12 PNGs. Screenshots are actually at `docs/exchange/screenshots.zip`, not `.exchange/screenshots.zip`.
- `.agents/local.md`: new local notes (SDK 36/build-tools 37, JDK 21, npx-only npm, no emulator/KVM/device, network and resource limits).
- `.gitignore`: ignore `.agents/local.md`.

## Open questions for the user

- The screenshots are of Microsoft To Do. Confirm that it is the intended visual and interaction reference (styling may need to be distinct).
- No device or emulator exists in the container. An APK has to be side-loaded by the user for any UI/notification testing.

## Design decisions by user

- None yet (no answers received in this session).

