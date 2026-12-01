# Dirks ToDo identity

The mark is an **orbit-check**: a mint orbit ring, a light check and an amber
satellite dot. The ring and dot tie the icon to the edit orbit; the check is the
task action. Palette: ink `#0E1116`, mint `#5FD3A8`, paper `#EDF1F7`, amber
`#F2B45C`.

## Files

| File | Use |
|---|---|
| `dirks-todo-identity.vectorcraft` | VectorCraft source, 512 px tile |
| `logo-orbit-check.svg` | web/app tile, scalable |
| `logo-orbit-check-512.png` | favicon and README preview |
| `logo-orbit-check-1024.png` | store/master raster |
| `icon-foreground.vectorcraft` | transparent adaptive-icon foreground |
| `foreground-<density>-<px>.png` | Android adaptive foregrounds |
| `legacy-<density>-<px>.png` | Android legacy launcher icons |

In-app copies live in `src/assets/brand/mark.svg` and `lockup.svg`.

The orbit ring uses a 30/512 stroke, the check 34/512 with round caps and joins.
The foreground keeps the mark inside the adaptive-icon safe circle; the tile
background is the Android colour `#0E1116`.

Re-export from VectorCraft after changing the mark; do not edit the PNGs.
