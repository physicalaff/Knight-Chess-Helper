# Knight Chess Helper 1.4 • privacy

This notice describes the review-only extension build, not older releases, the project website or a chess service.

- The toolbar opens a private extension page. Knight does not inject scripts, access websites, observe tabs, inspect browsing history, detect opponents, read clocks, or play moves. It does not request host access or optional site permissions.
- You paste the PGN yourself. The moves and evaluations stay in the review document's memory. Closing it clears that session. The extension stores only your display-language choice in its local browser storage; it does not save the PGN or send it to the developer.
- The rules library, engine, neural network and interface assets ship with the extension. There are no opening lookups, trackers, analytics, telemetry calls or external script downloads. There is no account.
- If you choose **Save PGN**, the browser downloads an annotated PGN; **Copy report** writes a summary to your clipboard. Neither happens automatically. The export is built from the moves, not the original player names or comments. You control any later sharing. Normal browser download and clipboard behaviour still applies.
- Older versions of Knight had different optional data flows. This version does not read or forward their saved settings, histories or telemetry identifier.

Questions: [open a project issue](https://github.com/physicalaff/Knight-Chess-Helper/issues). Do not include private game records.
