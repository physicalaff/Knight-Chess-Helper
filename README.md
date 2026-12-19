# Knight Chess Helper

**Paste a finished chess game, find a turning point and try the better line.** This review-only Chromium extension runs Stockfish 19 Lite in its own local tab. It does not install code on Chess.com or other websites. English and Russian are included.

[Project website](https://physicalaff.github.io/) · [User guide](docs/USER_GUIDE.md) · [Privacy](PRIVACY.md) · [Licences and engine source](THIRD-PARTY-NOTICES.md)

## Try a game

1. Open the **Knight Chess Helper** toolbar icon. Pin it from the extensions menu if needed.
2. Paste a **finished** game in PGN format or select **Use a sample game**. Nothing runs until you click **Review game**.
3. Pick a depth (7, 10 or 12) and click **Review game**. In the example, select **3…Nf6**: Black attacks the queen but leaves mate on f7. Compare **Better** and **Played** on Knight’s own board.
4. Click the graph, move rows or **Next mistake** to navigate. Filter by side or grade, copy the report or save an annotated PGN.

```pgn
1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0
```

A PGN should include its final result (1-0, 0-1 or 1/2-1/2); checkmate, stalemate or insufficient material can also establish a terminal position. Use a single main line. Comments and side variations are not analyzed. The review does not certify the origin of pasted game records.

## Installation and updates

This branch is the **1.4.0 review-only release candidate**. A merge, store approval and public release are separate steps. Check the version of any ZIP you install: an older 1.3.x release will behave differently.

To try this revision locally, build the release archive with `python3 tests/build-package.py`, unzip it to a folder, open `chrome://extensions` in Chromium (or `edge://extensions`), enable **Developer mode**, then **Load unpacked** and select that folder. There is no account or external engine download. Replace an unpacked build with a new one and press **Reload** to update.

**Changes since 1.3.x:** the extension has no content scripts, host permissions or live-board connection. The old floating overlay, automatic recording, live evaluation, manual/automatic hints and automated moves are not available, including on computer-game pages. A URL, modal or player name is not proof of a bot or a finished game. Instead, export a completed human **or bot** game from your chess service and paste its PGN into Knight. Legacy preferences cannot re-enable an overlay. This version no longer performs opening lookups or sends telemetry.

### How to read the numbers

- The review shows evaluations from White’s perspective in pawn units. Positive values favour White. `+#1` means White can mate in one move.
- Knight compares the played move with the best line in the position **before** the move. When available, it uses the played move’s score from the same search. Otherwise it evaluates the resulting position. The graph always uses the resulting position, so its score can differ slightly.
- Knight converts evaluation to an expected score with a sigmoid. For a drop of `d` in expected score on a 0–1 scale, move accuracy is `100 × exp(−4d)`. The engine’s top choice receives 100. Each side’s accuracy is its average over reviewed moves.
- The six grades run from best to blunder. Performance Elo is an uncalibrated estimate shown only after ten informative moves by that side. A dash means insufficient evidence. These are Knight’s own estimates and can differ from Chess.com Game Review and account ratings.

## По-русски

Откройте расширение через значок на панели браузера и выберите **Русский**. Вставьте PGN завершённой партии либо нажмите **Вставить пример партии**, выберите глубину и нажмите **Разобрать**. Данные не отправляются на сервер. Кнопки **К ошибке**, **Лучше** и **Сыграно** помогают сравнивать ходы. Отчёт можно скопировать, а PGN с комментариями движка — скачать.

В версии 1.4 нет доступа к сайтам, автоматической игры, подсказок на живой доске или телеметрии. Это относится и к партиям с ботами: их можно разобрать после завершения, импортировав PGN.

## Development

- `review.html` / `review-page.js`: isolated top-level extension page, lifecycle and language.
- `review.js`, `study.js`, `analysis-core.js`: completed-game import, grading and replay.
- `uci-worker.js`: dedicated, cancellable local engine session.
- `background.js`: toolbar action only. No tab contents, message endpoint or engine bridge.

```sh
node --test tests/*.test.cjs
python3 tests/build-package.py
```

The ZIP uses a fixed runtime allowlist and contains its manifest at the archive root. The repository retains older source and tests as historical regression coverage, but **the shipping artifact excludes legacy board-reading/move-execution code and test fixtures**. See [the store checklist](docs/STORE-CHECKLIST.md) for the real-browser smoke check and developer dashboard requirements.

## Development credits

The project author credits the following AI models for assistance during development.

| Family | Models |
| --- | --- |
| Gemini | Gemini 2.5 Pro, Gemini 3.1 Pro |
| Claude | Claude Opus 4.7, Claude Opus 4.8, Claude Opus 5, Claude Opus 5.5, Claude Fable 5, Claude Fable 5.1 |
| GPT | GPT 5.5, GPT 5.6, GPT 6.2 Sol, GPT 6.3 Astra |

[Contributing](CONTRIBUTING.md) · [Discussions](https://github.com/physicalaff/Knight-Chess-Helper/discussions)

See [third-party notices](THIRD-PARTY-NOTICES.md) for exact engine version, corresponding source and binary digests. Knight is independent of Chess.com.
