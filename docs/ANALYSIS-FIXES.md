# Analysis lifecycle fixes in 1.2.0

- Reduced stale-worker races: events from a terminated/replaced engine cannot
  resolve the active search. A failed `postMessage` immediately resolves an error.
- Terminal positions discard old principal variations instead of exposing stale
  candidate moves. Invalid UCI bestmove output is an explicit error.
- FEN structure is checked before engine startup: rank widths, kings, active color,
  castling syntax, en-passant rank and move counters.
- Delayed hints are discarded when the board changes, including
  the instant-play path. Turning autoplay off cancels the pending turn generation.
- Rebuilding the panel preserves the autoplay checkbox state.
- The background analysis request now acknowledges its message channel immediately;
  final results still arrive independently by request ID.
- Rapid request replacement sends one UCI stop, drains the stopped search, and
  does not retry superseded requests over newer searches.
- Reset/settings invalidation prevents an old analysis from repopulating the
  position cache; old pondering results cannot restore cleared prefetch data.

Run all tests with `node --test tests/*.test.cjs` on a Node version supporting
test globs, or pass the individual test paths. Live Chess.com integration still
requires separate validation.
