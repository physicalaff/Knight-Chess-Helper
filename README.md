# Knight Chess Helper

An open-source Chromium extension for chess study and practice against computer opponents on Chess.com. Stockfish runs in your browser and shows a position evaluation and up to three ranked, color-coded move arrows on the board.

**[Try the interactive demo](https://knight-chess-study.nativeconch64.chatgpt.site)**: choose one move in a fixed position and compare it with a recorded Stockfish evaluation. No installation or sign-in required.

**Try one finished game.** [Install Knight](#installation), open a completed Chess.com game, and pick a move you were unsure about. Compare your move with Stockfish’s top line. [See a worked example and share feedback](https://github.com/physicalaff/Knight-Chess-Helper/discussions/11).

Use Knight for post-game study or practice against bots only, not for assistance against other players.

<div align="center">

<img width="1200" height="642" alt="image" src="https://github.com/user-attachments/assets/a3f6d875-3eef-4a68-9911-00b31c2fc135" />

[Download](https://github.com/physicalaff/Knight-Chess-Helper/releases/latest) · [Installation](#installation) · [Project website](https://physicalaff.github.io/) · [Share feedback](https://github.com/physicalaff/Knight-Chess-Helper/discussions)

**New in 1.2.5:** a customizable hint hotkey, more reliable match history, and improved game review with accuracy and estimated game Elo for both sides.

<div align="center">

<p>
  <img src="https://img.shields.io/github/stars/physicalaff/Knight-Chess-Helper?style=for-the-badge&logo=github&color=7C84F2&labelColor=0A0A0B">
  <img src="https://img.shields.io/github/forks/physicalaff/Knight-Chess-Helper?style=for-the-badge&logo=github&color=7C84F2&labelColor=0A0A0B">
  <img src="https://img.shields.io/github/issues/physicalaff/Knight-Chess-Helper?style=for-the-badge&color=7C84F2&labelColor=0A0A0B">
  <img src="https://img.shields.io/github/last-commit/physicalaff/Knight-Chess-Helper?style=for-the-badge&color=7C84F2&labelColor=0A0A0B">
</p>
<p>
  <img src="https://img.shields.io/badge/Stockfish-WebAssembly-7C84F2?style=for-the-badge&labelColor=0A0A0B">
  <img src="https://img.shields.io/badge/Manifest-V3-7C84F2?style=for-the-badge&labelColor=0A0A0B">
  <img src="https://img.shields.io/github/license/physicalaff/Knight-Chess-Helper?style=for-the-badge&color=7C84F2&labelColor=0A0A0B">
</p>

</div>

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Interface Preview](#interface-preview)
- [Installation](#installation)
- [Documentation](#documentation)
- [Architecture](#architecture)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [Responsible Use](#responsible-use)
- [License](#license)

---

## Overview

Knight is a chess assistant built for analysis, study, opening preparation and post-game review directly inside your browser.

Stockfish WebAssembly analyzes positions locally without a remote engine. Online opening lookups can send the current board position (FEN) to the Lichess Opening Explorer. Optional usage telemetry is separate and sends a randomly generated client ID once per day when enabled.

- Bundled engine — no separate Stockfish installation or engine account
- Real-time evaluation and principal variations
- Redesigned dark and light themes

---

## Features

| Feature | Description |
|---|---|
| Stockfish Engine | WebAssembly analysis runs in the browser |
| Position Strength | Live centipawn evaluation bar with a numeric readout |
| Best-Move Hints | Up to three numbered, color-coded arrows on the board |
| Opening Book | Opening recognition and preparation suggestions |
| Match Statistics | Offline tracking of moves, phases and game history |
| Multi-Language | English and Russian out of the box |
| Light & Dark Themes | Theme switcher in a dedicated Settings tab |
| Manifest V3 | Modern, service-worker based architecture |

---

## Interface Preview

<details open>
<summary>Click to expand screenshots</summary>

<br>

<p align="center">
  <img src="docs/screenshots/main-ui.png" width="60%">
</p>

<p align="center">
  <img src="docs/screenshots/language-selector.png" width="40%">
</p>

</details>

---

## Installation

Knight is distributed via GitHub and loaded as an unpacked extension (it is not on the Chrome Web Store).

### Chromium browsers (Chrome, Edge, Brave, Opera)

1. Download the latest [release](https://github.com/physicalaff/Knight-Chess-Helper/releases) `.zip`.
2. Extract it into a dedicated folder.
3. Open `chrome://extensions` in your browser.
4. Enable Developer mode (top-right).
5. Click Load unpacked and select the extracted folder.
6. Open [Chess.com](https://www.chess.com/) and click the floating Knight icon.

A full step-by-step walkthrough with screenshots is available in the [User Guide](docs/USER_GUIDE.md#-installation).

### Firefox (experimental)

Open `about:debugging` → This Firefox → Load Temporary Add-on and pick any file inside the extension folder.

Note: Firefox support is in beta — most features work, but some may behave differently.

---

## Documentation

| Document | Contents |
|---|---|
| [User Guide](docs/USER_GUIDE.md) | Feature tour, interface reference, settings, install walkthrough, troubleshooting |
| [Contributing](CONTRIBUTING.md) | Build instructions, code architecture, and pull request guidelines |

The User Guide includes a clickable table of contents, so every heading is a jump-link.

---

## Architecture

<p align="center">
  <img width="100%" src="https://github.com/user-attachments/assets/0a9a8e6a-b5dd-4f61-8e42-2c2a322159c6" />
</p>

Knight is split into focused, single-responsibility modules:

| Layer | Responsibility |
|---|---|
| Content scripts (`ui.js`, `mouse.js`, `book.js`, `stats.js`) | Inject the dashboard, draw on the board, track stats |
| Background service worker (`background.js`) | Coordinate messages and engine requests (Manifest V3) |
| Offscreen document (`offscreen.js`) | Host the Stockfish WebAssembly worker |
| Engine layer (`engine.js`) | Run analysis, manage retries and evaluation parsing |

This keeps analysis responsive while remaining fully compatible with Manifest V3.

---

## Roadmap

- [x] Stockfish WebAssembly integration
- [x] Opening book
- [x] Statistics tracking
- [x] Full UI redesign (light and dark themes)
- [x] Multi-language support
- [ ] Puzzle / tactics trainer
- [ ] Exportable analysis reports
- [ ] Additional languages

---

## Contributing

Contributions are welcome.

- Star the repo to support the project
- Report bugs via [Issues](https://github.com/physicalaff/Knight-Chess-Helper/issues)
- Suggest features you would like to see
- Open a PR — see [CONTRIBUTING.md](CONTRIBUTING.md) for setup and guidelines

---

## Responsible Use

Knight is built for learning, analysis, opening preparation and reviewing your own games.

On Chess.com, use engine assistance for study or practice against computer opponents, never in games against other people. See the [Chess.com Fair Play Policy](https://www.chess.com/legal/fair-play).

---

## License

Knight Chess Helper is released under the MIT License.
Stockfish is licensed under the GPLv3.

<div align="center">

---

If Knight helps your chess, consider leaving a star.

</div>
