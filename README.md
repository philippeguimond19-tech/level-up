# LEVEL UP

Offline iPhone web app: daily routine checklist, Upper/Lower workout logger, MIND games and meal planning.

**Open:** https://philippeguimond19-tech.github.io/level-up/ → Safari → Share → **Add to Home Screen**.

- Single-file build: `index.html` (+ `sw.js` offline cache, `manifest.json`, `icon.png`), served by GitHub Pages from `main` / root.
- Source: `src/*.js`, `src/shell.html`, `src/sw.js`, `src/icon.svg`, `data/*.json`. Build: `python3 tools/build.py` (needs `rsvg-convert`).
- Personal data is **not** in this repo. Progress syncs to a private data repo through a fine-grained token entered in the app's Settings and stored only on the device. `tools/privacy_check.py` blocks any build that contains personal details.
- In-app self-tests: open `index.html?test=1`.
