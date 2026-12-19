# Contributing to Knight Chess Helper

First off — thank you for taking the time to contribute! 💙
Knight is an open-source project and every issue, idea and pull request helps.

Before diving in, the [**User Guide**](docs/USER_GUIDE.md) is the best place to understand how the extension is structured and what each feature does.

---

## 🚀 Ways to Contribute

### 🐛 Report a bug
Open an issue on the [Issues](https://github.com/physicalaff/Knight-Chess-Helper/issues) page and include:
- clear steps to reproduce,
- what you expected vs. what actually happened,
- your browser/version, and console logs if you have them.

### 💡 Suggest a feature
Open an issue describing the idea and the problem it solves. Mockups or examples are very welcome.

### 🔀 Submit a pull request
See the workflow below.

---

## 🔧 Development Setup

1. **Fork** the repository and clone your fork:
   ```bash
   git clone https://github.com/<your-username>/Knight-Chess-Helper.git
   cd Knight-Chess-Helper
   ```
2. **Create a branch** for your change:
   ```bash
   git checkout -b feature/my-cool-feature
   # or
   git checkout -b fix/my-bug-fix
   ```
3. **Load the extension** in Chrome via `chrome://extensions` → *Developer mode* → *Load unpacked* (select the project folder). Reload the extension after each change.

---

## ✅ Before You Open a PR

- Keep PGN import and rules in `study.js`, engine session handling in `uci-worker.js`, and the local review UI in `review.js`, `review-page.js` and their stylesheets.
- Preserve the no-host-permissions boundary. The toolbar must not inspect the current tab. The review page must not read or write a live board or accept messages/positions from websites.
- Run `node --test tests/*.test.cjs`, build the allowlisted ZIP with `python3 tests/build-package.py`, and try the actual review-only extension with a finished PGN. Follow [the store checklist](docs/STORE-CHECKLIST.md).
- Source files from the earlier page-injected version remain in the checkout for historical regression coverage; do not include them in the release package.
- Keep commits small, and open a PR against `main` describing the change, limitations and checks you ran.
