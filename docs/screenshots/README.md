# App screenshots

These are captures of the **current app**, not the design basis. The FigCraft
screen references stay in `docs/reference/`.

`e2e/screens.spec.ts` writes them and `e2e/screenshot.helper.ts` rewrites a file
**only when its bytes differ**. Unchanged screenshots are left untouched, so
they do not create a new binary blob in git.

| File | State |
|---|---|
| `01-today.png` | Today tab: My Day plus overdue, with the tab bar |
| `02-planned.png` | Planned tab: dated tasks grouped by day |
| `03-lists.png` | Lists tab: My Day card, Important/All tasks and custom lists |
| `04-list-shopping.png` | Shopping list with v2 task rows |
| `05-edit-orbit.png` | Full-screen edit orbit |
| `06-time-picker.png` | Analogue time picker opened from the orbit |
| `07-multi-select.png` | Two selected tasks and the batch bar |

Run only the capture test:

```sh
npx playwright test e2e/screens.spec.ts --workers=1
```

The date is frozen to 2026-11-30 in the test so the seeded content and header
are deterministic. Screens use a 390×844 viewport at 2× (780×1688).
