# scripts/ — tools that generate files

- `build.py` — builds the site: `src/` + `data/` → `public/index.html` and `public/js/app.<hash>.js`. Run after any change.
- `make_brand.py` — regenerates the logo and icon files in `brand/` (needs fonttools and cairosvg)
- `build-countries.mjs` — regenerates `data/countries.js` (one-off; see the comment at its top)
