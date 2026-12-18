# tests/ — automated checks

`smoke.py` (Playwright) opens the site at 8 screen sizes and checks layout, keyboard use, every view,
behaviour with data feeds down, reduced motion and no-WebGL. Serve `public/` locally, then:

    python3 tests/smoke.py http://127.0.0.1:8765/
