# Orbitals

**Beyond Earth. Within reach.**

Orbitals is an interactive 3D view of humanity's presence in space, running entirely in the browser: every upcoming and recent orbital launch on a globe, the International Space Station tracked in real time, the big satellite constellations, a launch simulator with a working cockpit, a hangar of rockets with an X-ray view, the Moon's landing sites and the solar system with active spacecraft.

**Live:** https://orbitals-app.vercel.app

![Orbitals homepage: a ray-traced black hole beside the Orbitals wordmark](docs/screenshots/home-desktop.jpg)

| Launches | Satellites and the ISS |
|---|---|
| ![Launch globe with country names and a coordinate readout](docs/screenshots/launches-dark.jpg) | ![ISS tracker with constellation shells](docs/screenshots/satellites.jpg) |

## What's in it

| View | What it shows | Real or simulated |
|---|---|---|
| Homepage | A black hole ray-traced live on the GPU | Light paths: real general relativity (Schwarzschild). Gas disc texture and colours: artistic model |
| Launches | Upcoming, recent and historic launches on a globe, countdowns, country and ocean names, coordinates | Launch data: live from Launch Library 2. Country borders: Natural Earth |
| Satellites | ISS position, ground track, visibility circle and crew; constellation counts; how signals travel | ISS position: real, propagated with SGP4 from live orbital elements. Counts: live from CelesTrak. Individual dots: real altitudes and inclinations, illustrative spacing |
| Launch view | A preview (upcoming) or replay (past) of a launch from the cockpit, chase or pad cameras, plus a Booster camera that follows the first stage through its flip, boostback, entry and landing burns to touchdown on a drone ship, landing zone or tower | Flight path: simulated, labelled as a simulated preview or replay. Booster serial, flight number, landing site, real landing outcome, launch result and webcast link: live from Launch Library 2 |
| Rockets | 3D models of real launch vehicles with an X-ray of tanks and engines | Dimensions from published specs; geometry simplified |
| Moon / Solar system | Landing sites, planets and active spacecraft | Planet positions: real, computed for the current moment with astronomy-engine (VSOP87, about 1 arcminute). Spacecraft positions and distances: live from NASA JPL Horizons |

## How it works

```
Browser (one HTML file, plain JS + three.js r128)
 ├─ WebGL views: globe, satellites, launch sim, hangar, Moon, solar system
 ├─ Black hole: a full-screen fragment shader that ray-marches light through curved space
 ├─ satellite.js: SGP4 propagation of the ISS from its two-line element set
 └─ fetches /api/*  ──►  Vercel serverless functions (Node)
                          ├─ /api/launches → Launch Library 2 (mirror as fallback)
                          ├─ /api/iss      → CelesTrak TLE + Launch Library 2 crew
                          ├─ /api/sats     → CelesTrak constellation groups
                          └─ /api/craft    → NASA JPL Horizons spacecraft ephemerides
```

### The black hole

Each pixel fires one ray from the camera and steps it backwards through the space around a non-rotating black hole, integrating the photon orbit equation `u″ + u = 3Mu²` in Cartesian form until the ray falls through the horizon, escapes to the stars, or crosses the gas disc, often several times. The halo above the shadow and the thin ring around it are the same disc seen again through bent light; nothing is drawn as a separate ring. Doppler beaming and gravitational redshift dim and tint the receding side.

Limits, stated plainly: the black hole does not spin (no Kerr frame dragging); the disc's turbulence, colour and brightness are an artistic model; the step integrator trades accuracy near the photon sphere for frame rate.

### Data integrity

- The status lamp says "Live" only when the launch data is under an hour old and came from the main Launch Library 2 API; data from the backup mirror (which can lag) is labelled as such.
- Every feed falls back gracefully: the main source, then a mirror, then the last good copy cached at the edge (up to a day), then a snapshot built into the page, which is labelled with the time it was saved.
- Launches that have already flown are moved out of "upcoming" even when the source hasn't updated yet.
- Failures are never cached, so one bad response can't overwrite good data.

### Engineering notes

- **Simple build.** `scripts/build.py` joins `src/` into one script, `public/js/app.<hash>.js`, and writes `public/index.html`. No bundler, no framework; libraries are self-hosted in `public/vendor/`.
- **Country lookup.** Natural Earth 1:50m borders, simplified and stored as per-ring coordinate deltas (47 KB gzipped instead of 107 KB as base64). A point-in-polygon test with bounding-box rejection names the place under the cursor, with a 30 km coastline tolerance so coastal launch pads aren't reported as ocean.
- **Caching.** API responses are cached at Vercel's CDN with `stale-while-revalidate`, which keeps the free Launch Library 2 tier (15 requests/hour) well within limits however many people visit.
- **Fonts.** Self-hosted WOFF2 (no third-party font requests). B612, designed for Airbus cockpit displays, for the interface and data; Instrument Serif for display type.
- **Guided tour.** A first-visit walkthrough spotlights each part of the Launches screen, with Skip, Back/Next, arrow keys and Escape; steps that aren't on screen are skipped on phones.
- **Honest motion.** Globe satellites follow their real Kepler periods, sped up 60× and labelled, measured against the rotating Earth so geostationary ones hold still. The ISS moves at real speed.
- **Accessibility.** Every list row (launches, satellites, rockets, Moon sites, planets) is a keyboard button: Tab to reach it, arrow keys to move, Enter or Space to pick, with the selection announced to screen readers. Views are labelled landmarks with their own headings, and the 3D canvas and its floating labels are hidden from screen readers because the lists carry the same content. axe-core reports zero WCAG 2.1 AA violations on every view in both themes.
- **Resilience.** No-WebGL and no-JavaScript visitors get an explanation instead of a blank page. The black hole pauses in background tabs, recovers from GPU context loss, and renders a still frame when reduced motion is requested.

## Design system

| Token | Dark | Light |
|---|---|---|
| Background | `#050505` / `#101012` | `#edeae3` |
| Text | `#f5f3ee` | `#1b1a18` |
| Secondary text | `#a1a1aa` | `#57534e` |
| Muted text | `#8b8b94` | `#655f59` |
| Accent (accretion amber) | `#ffb454` | `#e89b1c` (text: `#9a4a06`) |

All text pairings pass WCAG AA (4.5:1). Motion uses 150 / 250 / 400 ms tokens. The logo is the black hole seen edge-on: the photon ring forms the O and the disc crosses in front. Sources and exports are in `brand/`; regenerate with `python3 brand/make_brand.py`.

![Logo concepts](docs/screenshots/logo-concepts.jpg)

## Project layout

```
api/        Live data endpoints (Vercel serverless functions) → /api/launches, /api/iss, /api/sats, /api/craft
  _lib/     Shared protection used by every endpoint
src/        App source: shell.html (page) + js/ (one file per view) + components/ (black hole, shader)
public/     Exactly what the website serves; index.html and js/app.<hash>.js are built, vendor/ holds libraries
data/       Build inputs: saved launch snapshot, land and country borders
scripts/    build.py (builds the site), make_brand.py (logos), build-countries.mjs (borders)
brand/      Logo and icon sources
tests/      Playwright smoke tests
docs/       Screenshots for this README
.github/    Daily data snapshot, 10-minute keep-warm, Dependabot
```

Every folder has its own README explaining what's in it.

## Develop

```bash
python3 scripts/build.py   # rebuild public/ from src/ and data/
vercel dev                 # serve the page and /api locally
```

### Tests

```bash
pip install playwright && playwright install chromium
python3 -m http.server 8765 -d public &   # or vercel dev
python3 tests/smoke.py http://127.0.0.1:8765/ --shots /tmp/shots
```

The smoke suite checks the homepage at eight widths (1920 to 360 px) for overflow, touch-target size and script errors; keyboard entry; both homepage buttons; every view; theme switching; failed data feeds (the status must not claim "live"); reduced motion; and a browser without WebGL.

## The live globe

The Launches globe shows the Earth as it is right now: NASA Blue Marble by day, Black Marble city lights by night, with the day/night line computed from the Sun's real position. Every satellite dot is a real satellite, placed with SGP4 from CelesTrak's current elements (`/api/tle`) in a Web Worker (`src/workers/satworker.js`) once a second, so everything moves at real speed. Nothing on the globe is sped up.

## Speed

- **Fast first paint:** fonts are self-hosted (no render-blocking third-party stylesheet), scripts download in parallel (`defer`, `preload`), and the astronomy library loads in the background.
- **Less work on arrival:** the launch view, rocket hangar, Moon and solar system are built the first time they're opened (`lazyView` in `src/js/core.js`).
- **Smaller downloads:** the app is minified with terser at build time; photos go through Vercel's image service, resized to the size shown and served as AVIF/WebP, with a fallback to the original.
- **No lag on slow GPUs or big screens:** both the 3D views and the black hole watch their own frame rate and lower their render resolution when frames get slow, raising it again when there's headroom.

## Security

- **Outside data can't become code.** Everything from Launch Library 2 is cleaned on arrival (`src/js/safe.js`): angle brackets and control characters are removed, so no HTML tag can form, and other text is escaped where it is inserted.
- **Strict Content Security Policy** (`vercel.json`): scripts may only come from this site, no `eval`, no inline scripts or event handlers, no plugins, and the page can't be framed by another site. The app's JavaScript is a separate file for this reason.
- **No third-party code at runtime.** three.js, satellite.js and Astronomy Engine are self-hosted in `public/vendor/`.
- **Other headers:** HSTS, `nosniff`, `X-Frame-Options: DENY`, a strict referrer policy and a Permissions-Policy that turns off camera, microphone and location.
- **APIs are read-only and can't be used to flood the sources:** GET/HEAD only, and query strings are redirected away so the CDN cache can't be bypassed (`api/_lib/guard.js`).
- **No secrets.** The site uses only public, keyless data sources; there is nothing to steal from the repo.
- **CI:** workflows run with least privilege (keep-warm has no repo access), the checkout action is pinned to an exact commit, and Dependabot watches for updates.

## Data sources and credits

- Launches and ISS crew: [The Space Devs, Launch Library 2](https://thespacedevs.com/llapi)
- Orbital elements and constellation counts: [CelesTrak](https://celestrak.org)
- Photos: launch photos from [Launch Library 2](https://thespacedevs.com/llapi) with their credits; planets, spacecraft, Moon missions, rockets and the ISS from [Wikimedia Commons](https://commons.wikimedia.org) (freely licensed files only, author and license shown under each)
- Country borders: [Natural Earth](https://www.naturalearthdata.com) via [world-atlas](https://github.com/topojson/world-atlas)
- Spacecraft positions: [NASA JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) · Planet positions: [Astronomy Engine](https://github.com/cosinekitty/astronomy)
- SGP4: [satellite.js](https://github.com/shashwatak/satellite-js) · 3D: [three.js](https://threejs.org)
- Fonts: [B612](https://github.com/polarsys/b612) (OFL) and [Instrument Serif](https://github.com/Instrument/instrument-serif) (OFL)

## Roadmap

- Pick any satellite by name and see its orbit (CelesTrak element sets are already fetched server-side)
- "Is the ISS over me tonight?" pass predictions from the visitor's location
- Live webcast embed during launches
- Error monitoring with Sentry (minimal, no session replay)
