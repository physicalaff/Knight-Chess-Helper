# Silent UI and panel fixes in 1.2.0

- Removed the optional character theme, its animated image, music, greeting audio,
  victory audio, audio settings, and all background/offscreen audio handlers.
- Old stored settings and backups now merge only recognized configuration keys;
  removed switches cannot return after an upgrade or restore.
- Panel width fits small viewports. Resizing repositions the panel and bubble.
- Settings scrolling is constrained by viewport height; the footer remains reachable
  even in a 360-pixel-high window.
- Main/settings transitions no longer schedule timers that can reopen an old view.
- Hidden views have a root-scoped display rule; visible main-view layout is separate.

The existing delay, top-ten selection, top-three arrows, regular/Rage modes and
Stockfish analysis are retained.

## Validation

Run `node --test "tests/*.test.cjs"` for unit, package and real Stockfish tests.

For browser UI checks, serve the project locally:

```powershell
python -m http.server 8766 --bind 127.0.0.1
```

Open `http://127.0.0.1:8766/tests/ui-preview.html` and run
`await runKnightUiChecks()` in its browser console. This loads the actual UI and
CSS with mocked extension storage and engine, never a live game.

Checked dimensions: 1000×700 (Russian), 400×600 (English), 320×480 (Russian),
1000×360 (English). Checks cover panel bounds, scrolling to the settings footer,
main/settings transitions, rapid switching, analysis/developer/regular/Rage tabs,
light/dark themes, retained controls, and absence of sound messages/runtime errors.
These are DOM/layout checks, not a visual comparison against screenshots or a
live Chess.com test.
