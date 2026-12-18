# src/ — the app's source code

Edit files here, then run `python3 scripts/build.py` to rebuild the site in `public/`.

- `shell.html` — the page: markup, styles, and the placeholder where the built script goes
- `js/` — the app, one file per part (listed in the order the build joins them)
  - `safe.js` cleaning of outside data so it can never become HTML (security)
  - `data.js` built-in data: planets, spacecraft, stats, glossary, saved launch snapshot
  - `geo.js` country lookup · `shim.js` tiny React shim for the components
  - `rockets.js` rocket specs · `core.js` shared helpers, data loading, view switching
  - `cockpit.js`, `xray.js`, `launch.js` launch simulator · `hangar.js` rocket hangar
  - `earth.js` launch globe · `sats.js` satellites and ISS · `moon.js` · `solar.js`
  - `theme.js` light/dark · `intro.js` homepage · `tour.js` guided tour
  - `a11y.js` keyboard and screen reader access · `main.js` start-up
- `components/` — the black hole and shader animations (`.tsx` originals, `.js` used by the build)
