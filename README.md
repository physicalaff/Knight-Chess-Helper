# Knight Chess Helper

**Review a finished game, find a turning point and try the better line.** Knight is a Chromium extension for Chess.com with Stockfish 19 Lite running locally in a Web Worker. The panel is available in English and Russian.

**[Try the interactive demo](https://knight-chess-study.nativeconch64.chatgpt.site)**: choose one move in a fixed position and compare it with a recorded Stockfish evaluation. No installation or sign-in required.

[Install](#installation) · [Try a game](#try-a-game) · [Русская инструкция](#по-русски) · [User guide](docs/USER_GUIDE.md) · [Report a bug](https://github.com/physicalaff/Knight-Chess-Helper/issues)

<img width="1200" height="642" alt="image" src="https://github.com/user-attachments/assets/a3f6d875-3eef-4a68-9911-00b31c2fc135" />

## Installation

1. Download a ZIP from [Releases](https://github.com/physicalaff/Knight-Chess-Helper/releases) or use the source checkout. Extract it to a folder you will keep.
2. Open `chrome://extensions` in Chrome or `edge://extensions` in Edge. Enable **Developer mode** and select **Load unpacked**.
3. Choose the directory containing `manifest.json`. Refresh any open Chess.com tabs.
4. Open [Analysis](https://www.chess.com/analysis), click the floating Knight icon, choose a language and decide whether to opt into telemetry.

To update an unpacked copy, replace its files, click **Reload** on the extension card and refresh the page. No build step or engine account is required.

## Strength in 1.3.0

**Regular** and **Rage** remember separate Stockfish targets. Both sliders cover 1320–3190 in steps of 10, with initial values of 1500 and 2300 on a fresh install. An older single setting goes to the last active mode. Values outside the supported range are clamped.

Knight now sends `UCI_LimitStrength` and `UCI_Elo` to Stockfish 19 Lite. Limited searches use a 900 ms budget per position. The engine picks the move directly. Opening lookups and random choices from a list no longer override it. The target is a [Stockfish strength setting](https://official-stockfish.github.io/docs/stockfish-wiki/Stockfish-FAQ.html), so expect differences from a Chess.com account with the same number.

Hints follow the selected Elo by default. **Hints without the Elo limit** uses an unrestricted depth-10 search for suggestions. Moves executed against bots still use the chosen level. Game review always releases the Elo cap and follows its own depth selector.

## Try a game

<p align="center">
  <img src="docs/screenshots/review-1.3.png" width="54%" alt="Knight shows the position after 3…Nf6, the evaluation graph and a better defence">
  <img src="docs/screenshots/hints-1.3.png" width="39%" alt="Auto hints enabled with the three-move option">
</p>

Open the bar chart in the left rail. For a finished game, select **Review game** to read the available history. For a reproducible example, select **+ PGN**, paste this game and start the review.

```pgn
1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0
```

Select **3…Nf6**. Both the bishop on c4 and the queen on h5 attack f7. Developing the knight attacks the queen but leaves mate on f7. Try **3…Qe7** instead. The queen now defends f7. The exact recommendation can change with search depth.

| Control | What happens |
| --- | --- |
| Quick · 7 / Standard · 10 / Deep · 12 | Sets Stockfish search depth for this review. A deeper search can take longer. |
| Graph or move row | Jumps to the position after the selected move. The white area grows when White gains ground. |
| ← / → | Steps through the main line with the controls or the keyboard while the review has focus. |
| Next mistake | Cycles through mistakes and blunders for both sides. |
| Better / Played | Compares the recommended move with the game on a separate board. Select a move in the engine line to see the continuation. |
| Statistics and accuracy | Shows counts by grade for each side. |
| Side and grade filters | Narrow the move list and arrow navigation to one side, a grade, or all mistakes and blunders. The graph and accuracy retain the full game. |
| Save PGN | Downloads the reviewed main line with evaluation tags, grades and Stockfish lines. Player names, original comments and variations are omitted. |
| Copy report | Copies the accuracy, moves, grades, scores and engine lines as text. |
| Cancel | Stops the review queue. The current engine search may finish in the background. |

**Missing moves?** Knight looks for the board history, a readable main line and locally observed positions. It selects the longest legal sequence available. A late start, a replay or changes to the site can leave gaps. Check the source and number of plies above the chart. For a complete review, paste one standard chess PGN. Pasted PGN takes priority until cleared. Comments and side variations are excluded from the review.

### How to read the numbers

- The review shows evaluations from White’s perspective in pawn units. Positive values favour White. `+#1` means White can mate in one move. The main panel’s evaluation bar uses the side at the bottom of the board.
- Knight compares the played move with the best line in the position **before** the move. When available, it uses the played move’s score from the same search. Otherwise it evaluates the resulting position. The graph always uses the resulting position, so its score can differ slightly.
- Knight converts evaluation to an expected score with a sigmoid. For a drop of `d` in expected score on a 0–1 scale, move accuracy is `100 × exp(−4d)`. The engine’s top choice receives 100. Each side’s accuracy is its average over reviewed moves.
- The six grades run from best to blunder. Performance Elo is an uncalibrated estimate shown only after ten informative moves by that side. A dash means insufficient evidence. These are Knight’s own estimates and can differ from Chess.com Game Review and account ratings.

## Auto hints

Use the **Auto hints** switch in the game tab. The preference is saved locally and starts off. A green dot on the floating icon indicates the switch is on. Close the panel with **×** and keep the board in view. No key binding is required.

- The green arrow marks the move selected at the current level. **Top three moves** adds amber and violet alternatives when available.
- On the analysis board, arrows follow the side to move. Against a computer opponent, they wait for the bottom side’s turn. A detected game result also enables study on the finished board.
- A position change, board flip or disabled switch clears stale arrows. Automatic hints pause during review, autoplay and while the tab is hidden. They never execute moves.
- Manual hints and a configurable shortcut remain available. **Autoplay** and **Rage + Bullet** can execute moves only on recognized computer-game pages. Leave them off for manual practice.

Use Knight for study, completed games and training against computers. Never use engine assistance during games against other people. Read the [Chess.com Fair Play Policy](https://www.chess.com/legal/fair-play).

## По-русски

1. Распакуйте ZIP, откройте `chrome://extensions`, включите режим разработчика и нажмите **Загрузить распакованное расширение**. Выберите папку с `manifest.json`.
2. Обновите вкладку Chess.com. Откройте Knight, выберите русский язык и настройте телеметрию.
3. На доске анализа или в игре с ботом включите **Автоподсказки**. Панель можно свернуть. Снимите флажок **Три лучших хода**, чтобы оставить только зелёную стрелку.
4. Для разбора нажмите значок диаграммы слева. Выберите глубину и нажмите **Разобрать**. Если история неполная, вставьте одну партию через **+ PGN**.
5. Нажмите **К ошибке**, затем **Лучше**. Выбирайте ходы в варианте движка, чтобы пройти его на мини-доске. Кнопка **Сыграно** возвращает позицию из партии. **Скопировать отчёт** сохраняет текст в буфер обмена.

**Сила движка.** У обычного режима и «Рейджа» отдельные настройки от 1320 до 3190 Elo. Переключатель «Подсказки без лимита Elo» снимает ограничение только для стрелок. Разбор партии всегда работает на выбранной глубине без ограничения Elo.

**Фильтры и экспорт.** Выберите сторону и качество хода под мини-доской. Стрелки переключают только отобранные ходы. «Скачать PGN» сохраняет всю разобранную последовательность с оценками и вариантами, без имён игроков.

## Privacy and development

Stockfish and PGN parsing run locally. Knight uses browser storage for preferences, counters and recent history. The optional opening-name lookup sends a FEN to the Lichess Opening Explorer when enabled. It defaults to off. Optional telemetry sends a random client ID to a Google Apps Script endpoint at most once per day after a successful ping. The extension does not call an AI model to grade games.

- `engine.js` collects board positions. `background.js`, `offscreen.js` and `uci-worker.js` coordinate the engine.
- `study.js` validates moves and reconstructs notation. `analysis-core.js` parses variations and scores moves.
- `hints.js` manages automatic arrows. `review.js`, `ui.js` and `style.css` render the panel.

Run the tests and package the checkout with Node.js, Python 3 and Git.

```sh
node --test tests/*.test.cjs
python tests/build-package.py
```

For browser checks, serve the repository locally with `python -m http.server 8000 --bind 127.0.0.1`, open `http://127.0.0.1:8000/tests/ui-preview.html` and run `await runKnightUiChecks()` in the console. The fixture uses mocked storage and engine responses.

## Development credits

The project author credits the following AI models for assistance during development.

| Family | Models |
| --- | --- |
| Gemini | Gemini 2.5 Pro, Gemini 3.1 Pro |
| Claude | Claude Opus 4.7, Claude Opus 4.8, Claude Opus 5, Claude Opus 5.5, Claude Fable 5, Claude Fable 5.1 |
| GPT | GPT 5.5, GPT 5.6, GPT 6.2 Sol, GPT 6.3 Astra |

[Contributing](CONTRIBUTING.md) · [Discussions](https://github.com/physicalaff/Knight-Chess-Helper/discussions)

## Licences and sources

Knight’s original code uses the [MIT licence](LICENSE). The following bundled components have their own terms.

- [Stockfish.js 19.0.2 source and build instructions](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) · [GPLv3](stockfish/Copying.txt). The Lite single-threaded JS and WASM pair from [the npm package](https://www.npmjs.com/package/stockfish/v/19.0.2) is bundled as `stockfish/stockfish.{js,wasm}`. The [Stockfish project](https://github.com/official-stockfish/Stockfish) and its contributors provide the engine.
- [chess.js 1.4.0](https://github.com/jhlywa/chess.js/tree/v1.4.0) · [BSD-2-Clause](vendor/chess.LICENSE.txt). Its CommonJS build is wrapped in a local namespace for the extension.

Knight is an independent project. Chess.com does not provide the review scores.
