# Knight • review a completed game

**Version:** 1.4.0 review-only build. If you have 1.3.x, its floating controls and optional network features differ.

1. Open the Knight extension from your browser toolbar; it opens its own tab. Change the language in the upper right.
2. In your chess service, export a finished game as PGN. Paste it in the PGN box. A valid final result may be a win on time or resignation; the board does not have to end in checkmate. A lone FEN or ongoing game with * is not a finished game.
3. For a short example, use **Use a sample game** while the input is empty. The button will not overwrite a pasted game or run analysis automatically.
4. Select **Quick (7)**, **Standard (10)** or **Deep (12)** and **Review game**. The first run starts the engine bundled with the extension. **Cancel** stops that session. Neither the engine nor the score is sent to any site.
5. The graph shows score from White's perspective. Click a move to see the board after it. Use the arrow buttons or, with the review focused, Left and Right keys. **Next mistake** cycles through mistakes and blunders. Choose **Better** or a variation move to compare it to what was played. A mate score is not a pawn score.
6. The white/black and grade filters restrict the list and navigation; summary values are for the complete review. Performance Elo is an uncalibrated estimate shown only with enough informative moves.
7. **Save PGN** downloads the analyzed main line with evaluations, grades and continuations. **Copy report** puts a text summary on your clipboard. Neither includes the original player names or comments. The review itself is not saved when you close the tab.

### Where are the board overlays?

They were removed for fair play. This version cannot see or change a website's board. It has no website permissions, uses no content scripts and does not infer a bot or completed game from route names or page text. Export the PGN of a finished human or computer game and open Knight instead. A PGN result is user-supplied, not proof from the chess server.

### If the import fails

Use one standard chess game with legal moves and a final result (1-0, 0-1 or 1/2-1/2). Terminal positions such as checkmate are accepted even without a result marker. Do not paste a board diagram, FEN by itself, multiple games or a game still in progress. A PGN can start from a SetUp/FEN position, but it must include moves.

[Privacy](../PRIVACY.md) · [Installation](../README.md#installation-and-updates) · [Licences](../THIRD-PARTY-NOTICES.md)
