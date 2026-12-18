# public/ — exactly what the website serves

Vercel publishes this folder as the site (`outputDirectory` in `vercel.json`).

- `index.html` and `js/app.<hash>.js` — **built files, don't edit by hand**; run `python3 scripts/build.py`
- `vendor/` — third-party libraries, self-hosted so no outside server can change the code the page runs
- `fonts/` — self-hosted fonts (B612, Instrument Serif) with their licenses
- `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`, `og.jpg` — icons and the link-preview image
- `robots.txt`, `sitemap.xml` — for search engines
