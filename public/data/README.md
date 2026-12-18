# public/data

`tle.json` is a saved copy of CelesTrak's orbital elements for every active satellite, written
twice a day by `.github/workflows/satellite-elements.yml` (`scripts/fetch-tle.mjs`). `/api/tle`
serves it when CelesTrak won't answer Vercel directly. Don't edit it by hand.
