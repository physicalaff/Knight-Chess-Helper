# Knight Chess Helper 1.2.0

- Chess.com only; no Lichess or Worldchess content-script adapters added.
- Autoplay min/max delay in seconds (0–60), sampled uniformly once per move.
  The range applies after analysis and before mouse actions. Analysis, mouse
  movement, and the existing input animations add time; this is not a wall-clock
  guarantee from the beginning of the turn. Explicit limits also apply to bullet
  mode and book moves. Reversed limits normalize max to min.
- Random candidate selection requests UCI MultiPV 10 and chooses uniformly among
   the returned unique moves. Fewer legal moves means
  fewer candidates. This mode bypasses the opening book and shallow mistake searches.
- Hint renders up to three ranked arrows: green #1, amber #2, purple #3, with rank
  labels. Arrows follow board resize/scroll and clear when the position, orientation,
  or board changes, on reset, or after eight seconds.
- Bundled Stockfish WebAssembly only; no external engine setup is required.
- Shared UCI session handles readiness, stopped searches, MultiPV score parsing,
  and worker recovery instead of duplicating the engine state machine.

## Isolation, not invisibility

Content scripts already execute in Chrome's isolated world; engine workers execute
in extension-owned contexts. No interface-library script is inserted into the page.
However, the injected panel, styles, assets and board arrows are observable DOM.
A `Map` and `URL.createObjectURL` cache cannot make the extension undetectable,
hide DOM mutations, or guarantee account safety. No stealth guarantee is made and
no additional detection-bypass mechanisms were added.

Chess.com can restrict engine assistance and automated play; using these features
against other players can lead to account sanctions.

## Checks

```powershell
node --test "tests/*.test.cjs"
node --check ui.js
node --check engine.js
node --check background.js
node --check offscreen.js
```

Tests cover UCI fixtures, cancellation, cache invalidation, arrows and the bundled
Stockfish WASM returning ten candidates. Live Chess.com integration still needs
separate validation; passing these tests does not establish that it works.
