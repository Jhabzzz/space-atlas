# api/ — live data endpoints

Each file here becomes a serverless function on Vercel at `/api/<name>`. They fetch public space data,
trim it, and let Vercel's CDN cache it so visitors never hit the sources directly.

| File | URL | Source | Cached |
|---|---|---|---|
| `launches.js` | `/api/launches` | Launch Library 2 (The Space Devs), mirror as backup | 15 min |
| `iss.js` | `/api/iss` | CelesTrak (ISS orbit) + Launch Library 2 (crew) | 30 min |
| `sats.js` | `/api/sats` | CelesTrak satellite counts | 6 h (falls back to the copy in `public/data/tle.json`, saved twice a day by a GitHub Action) |
| `craft.js` | `/api/craft` | NASA JPL Horizons (spacecraft positions) | 1 h |
| `boosters.js` | `/api/boosters` | Launch Library 2 detailed records: booster serial, landing, webcast (nearest 30 launches) | 3 h |
| `media.js` | `/api/media` | Wikimedia Commons photos (free licenses only) with author and license | 1 week |
| `facts.js` | `/api/facts` | Launch Library 2: each hangar rocket's launch/landing record and specs, most-flown booster, launches this year | 12 h |
| `tle.js` | `/api/tle` | CelesTrak: orbital elements (TLEs) for every active satellite, with a class per satellite (Starlink, low orbit, navigation, geostationary, other). The globe computes each one's real position from these, live, in a background worker | 6 h (falls back to the copy in `public/data/tle.json`, saved twice a day by a GitHub Action) |
| `_lib/guard.js` | (not an endpoint) | Shared protection: GET only, no cache-busting query strings, safe headers | |

Failures are never cached, so one bad answer can't replace good data.
