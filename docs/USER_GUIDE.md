<div align="center">

<img src="../assets/Knight.png" width="90" alt="Knight">

# 📘 Knight Chess Helper — User Guide

*Everything you need to install, understand and get the most out of Knight.*

</div>

---

## 📑 Contents

> Click any line to jump directly to that part of the guide.

1. [🚀 Overview](#-overview)
2. [🧩 Core Features](#-core-features)
3. [🖥️ The Dashboard](#️-the-dashboard)
4. [♟️ Modes](#️-modes)
5. [⚙️ Settings & Strength Presets](#️-settings--strength-presets)
6. [🎨 Themes](#-themes)
7. [🛠️ Installation](#️-installation)
8. [❓ Troubleshooting](#-troubleshooting)
9. [💬 FAQ](#-faq)

---

## 🚀 Overview

Knight is a local-first analysis assistant that injects a clean, draggable dashboard into Chess.com. It uses a **local Stockfish WebAssembly engine**, so every evaluation happens on your own machine and keeps working offline on an already loaded board. Two optional features make network requests: the online opening-name lookup and anonymous telemetry. See [Is my data sent anywhere?](#-faq) in the FAQ.

Use it to **study positions, review your games, prepare openings and train** against adjustable engine strength.

[↑ Back to contents](#-contents)

---

## 🧩 Core Features

| Feature | What it does |
|---|---|
| 🧠 **Local Stockfish engine** | Stockfish 19 Lite runs in the browser via WebAssembly |
| 📊 **Position strength bar** | Live centipawn evaluation with a clear numeric readout |
| 🎯 **Best-move hints** | Draws the engine's recommended move as an arrow on the board |
| 📖 **Opening book** | Recognises the opening and suggests theory-backed continuations |
| 📈 **Statistics** | Tracks moves played, current game phase and game history offline |
| 🌍 **Languages** | Full English and Russian interface |

[↑ Back to contents](#-contents)

---

## 🖥️ The Dashboard

Knight injects a floating, draggable panel with a redesigned, **icon-rail** layout:

- **Left rail** — switch between modes (Game, Rage, Analysis, Developer) and open Settings.
- **Status pills** — show your colour and the current game phase (Opening · Middlegame · Endgame).
- **Position strength** — the evaluation bar and number at the top of the panel.
- **Live stats** — moves played, clock and phase at a glance.
- **Move history** — a running list of the latest moves.
- **Actions** — request a hint or reset the panel.

The whole panel is available in both **dark** and **light** themes (see [Themes](#-themes)).

[↑ Back to contents](#-contents)

---

## ♟️ Modes

| Mode | Purpose |
|---|---|
| 🎮 **Game** | The standard analysis view — evaluation, hints and stats while you play or review. |
| 🔥 **Rage** | A second saved strength level and optional Bullet controls for bot games. |
| 📊 **Analysis** | A dedicated panel for stepping through a game's key moments and evaluations. |
| 〈〉 **Developer** | Diagnostics and debug information for contributors. |

Turn on **Auto hints** from the game tab to see arrows after each move on a study board or on your turn against a computer. Close the panel with **×**. A green dot on the floating icon indicates the saved preference. Disable **Top three moves** to see a single recommendation. Auto hints pause while reviewing a game, running autoplay or viewing another tab.

In **Analysis**, use **+ PGN** for a complete move record or leave the field empty to use detected history. Choose a search depth and click **Review game**. Select a point on the chart, step with the arrow keys or click **Next mistake**. Use **Better** to compare a line and **Played** to return to the game. Click individual moves in the suggested line to see each position. The review board is independent of the site board.

![Knight game review](screenshots/review-1.3.png)

Knight grades the moves actually played and shows accuracy and an approximate performance Elo for each side. A dash means there were too few positions to estimate Elo. This estimate only describes that game and is separate from the account rating and the engine strength setting.

**Match History** shows results Knight can verify from the game-over message. Each game is counted once while its ID is retained, and missing account ratings are shown as a dash. Older, unverified history is kept on disk but excluded from the new history and counters.

[↑ Back to contents](#-contents)

---

## ⚙️ Settings & Strength Presets

Open **Settings** from the gear icon at the bottom of the left rail. From here you can choose your language, theme, and engine strength.

Use **Hint hotkey** to assign any key or key combination to the hint action. Click **Set key**, press the desired key, and then use it directly on the board without opening the panel. The binding is ignored while you type in a text field.

The **Regular** and **Rage** sliders independently set Stockfish’s native target Elo, from 1320 to 3190. The number describes the engine setting and cannot predict an account rating. Choose a numeric preset to change the active mode. Switching modes restores the last value for that mode. The **Hints without the Elo limit** checkbox affects arrows only. The game review always uses its own depth with the strength limit disabled.

In a review, filter by colour or grade to step through the selected moves. The evaluation graph covers the whole game. Choose **Save PGN** to download the reviewed main line, including Stockfish comments. The file omits player names and side variations.

[↑ Back to contents](#-contents)

---

## 🎨 Themes

Knight ships with a polished **theme switcher** in the Settings tab:

- 🌙 **Dark** — the default near-black, indigo-accented interface.
- ☀️ **Light** — a clean, bright variant for daytime use.

Rage mode keeps its higher-strength controls and red accents. The interface has no music, greeting audio, or victory audio.

[↑ Back to contents](#-contents)

---

## 🛠️ Installation

Knight runs locally and is loaded as an **unpacked extension**.

### Step 1 — Download the release
Go to the [Releases](https://github.com/physicalaff/Knight-Chess-Helper/releases) page and download the latest `Knight-Chess-Helper-vX.X.X.zip` from the **Assets** section.

![Download release](screenshots/Screenshot_1.png)

### Step 2 — Extract the archive
Extract the ZIP into a dedicated folder (e.g. `Knight-Chess`).

![Extract archive](screenshots/Screenshot_2.png)

### Step 3 — Open the Chrome menu
In Chrome, click the **⋮** menu in the top-right corner.

![Open Chrome menu](screenshots/Screenshot_3.png)

### Step 4 — Go to Extensions
Hover over **Extensions** to open the submenu.

![Extensions](screenshots/Screenshot_4.png)

### Step 5 — Manage Extensions
Click **Manage Extensions** to open `chrome://extensions/`.

![Manage Extensions](screenshots/Screenshot_5.png)

### Step 6 — Enable Developer Mode
Toggle **Developer mode** **ON** (top-right of the Extensions page).

![Developer Mode](screenshots/Screenshot_6.png)

### Step 7 — Load unpacked
Click **Load unpacked** (top-left).

![Load Unpacked](screenshots/Screenshot_7.png)

### Step 8 — Select the folder
Pick the **Knight-Chess** folder you extracted in Step 2.

![Select folder](screenshots/Screenshot_8.png)

### Step 9 — Verify it's active
The **Knight Chess Helper** card should appear — make sure its toggle is **ON**.

![Active](screenshots/Screenshot_9.png)

✅ You're ready! Open [Chess.com](https://www.chess.com/) and click the floating Knight icon to open the dashboard.

[↑ Back to contents](#-contents)

---

## ❓ Troubleshooting

> [!IMPORTANT]
> **The language screen is unresponsive.**
> Update to the latest release — this was fixed in earlier versions.
>
> **The panel is cut off at the bottom.**
> Scroll inside the panel; adaptive scrolling is enabled.
>
> **The clock shows the wrong time.**
> Make sure you're in a live game. The clock aligns to the bottom player; toggle the panel off and on to reset.

[↑ Back to contents](#-contents)

---

## 💬 FAQ

**Is my data sent anywhere?**
Stockfish evaluation and PGN review run locally, and preferences, counters and recent history stay in your browser's storage. Two optional features make network requests:

- **Online opening lookup.** When the **Opening name via Lichess (sends FEN)** option is on, Knight sends the current board position as a FEN string to the Lichess Opening Explorer to get the opening name. It only does this in the opening phase. The option is off by default.
- **Anonymous telemetry.** When you opt in (on first run or with the **Anonymous Telemetry** switch in Settings), Knight sends a randomly generated client ID to a Google Apps Script endpoint, at most once per day. The request contains only that ID, not your moves, positions or games.

**Does it work offline?**
The engine works without a network connection on an already loaded board. Loading Chess.com and looking up openings online require a connection.

**Which browsers are supported?**
Knight targets Chromium browsers with Manifest V3 and offscreen document support.

**How should I use it?**
For analysis, study, opening prep and reviewing your own games. Please respect the Terms of Service of any platform where you play.

[↑ Back to contents](#-contents)
