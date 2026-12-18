"""Orbitals smoke tests (Playwright for Python).

Usage:
  python3 tests/smoke.py [base_url] [--chrome /path/to/chrome] [--shots dir]

base_url defaults to http://127.0.0.1:8765/ (serve the public/ folder with any static server,
plus mock files under /api/ if you want "live" data offline). Exits non-zero on failure.
"""
import asyncio, sys, os
from playwright.async_api import async_playwright

args = sys.argv[1:]
BASE = next((a for a in args if a.startswith('http')), 'http://127.0.0.1:8765/')
CHROME = args[args.index('--chrome') + 1] if '--chrome' in args else None
SHOTS = args[args.index('--shots') + 1] if '--shots' in args else None
GL = ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
WIDTHS = [(1920, 1080), (1440, 900), (1280, 800), (1024, 768), (768, 1024), (430, 932), (390, 844), (360, 740)]
failures = []

def check(cond, msg):
    print(('  ok   ' if cond else '  FAIL ') + msg)
    if not cond: failures.append(msg)

async def open_page(browser, w=1440, h=900, **ctx):
    # bypass_csp: Playwright's own helpers use eval, which the site's Content Security Policy forbids
    c = await browser.new_context(viewport={'width': w, 'height': h}, bypass_csp=True, **ctx)
    p = await c.new_page(); p.errors = []
    p.on('pageerror', lambda e: p.errors.append(str(e)))
    await p.goto(BASE, wait_until='domcontentloaded')
    return c, p

async def booted(p):
    await p.wait_for_function("!document.getElementById('enterGlobe').disabled", timeout=30000)

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME, args=GL)

        print('Homepage at representative widths')
        for w, h in WIDTHS:
            c, p = await open_page(b, w, h); await booted(p); await p.wait_for_timeout(1500)
            check((await p.inner_text('#intro h1')).strip() == 'Orbitals', f'{w}px: heading reads Orbitals')
            check(not await p.evaluate('document.documentElement.scrollWidth > innerWidth'), f'{w}px: no horizontal overflow')
            box = await p.locator('#enterGlobe').bounding_box()
            check(box and box['height'] >= 44, f'{w}px: primary button is at least 44px tall')
            check(not p.errors, f'{w}px: no script errors {p.errors[:1]}')
            if SHOTS: await p.screenshot(path=os.path.join(SHOTS, f'home-{w}.png'))
            await c.close()

        print('Homepage actions and keyboard')
        c, p = await open_page(b); await booted(p)
        check(await p.evaluate("document.activeElement.id") == 'enterGlobe', 'focus starts on Start exploring')
        await p.keyboard.press('Enter'); await p.wait_for_timeout(800)
        check(await p.evaluate("getComputedStyle(document.getElementById('intro')).opacity") == '0', 'Enter on Start exploring opens the app')
        check(await p.get_attribute('#tabs button[data-v=earth]', 'aria-current') == 'page', 'Launches tab marked as current page')
        await p.wait_for_timeout(900)
        check(await p.locator('#tourPop').is_visible(), 'welcome pop-up appears on first entry')
        await p.click('#tourPop [data-p=go]'); await p.wait_for_timeout(300)
        check(await p.evaluate("document.body.classList.contains('touring')"), 'Take the tour starts the guided tour')
        check(await p.locator('#tourTip [data-a=skip]').is_visible(), 'tour has a Skip button')
        await p.keyboard.press('Escape'); await p.wait_for_timeout(200)
        check(not await p.evaluate("document.body.classList.contains('touring')"), 'Escape skips the tour')
        await p.focus('#eList .row'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.wait_for_timeout(500)
        check(await p.evaluate("document.activeElement.matches('#eList .row.sel[aria-current=true]')"), 'keyboard: arrow + Enter picks a launch and keeps focus on it')
        theme = await p.evaluate('document.documentElement.dataset.theme')
        await p.click('#themeBtn')
        check(await p.evaluate('document.documentElement.dataset.theme') != theme, 'theme button switches theme')
        for v in ['sats', 'launch', 'hangar', 'moon', 'solar', 'earth']:
            await p.click(f'#tabs button[data-v={v}]'); await p.wait_for_timeout(1200)
            check(await p.evaluate(f"document.getElementById('v-{v}').classList.contains('act')"), f'tab {v} opens its view')
        await p.click('#top .brand'); await p.wait_for_timeout(700)
        await p.click('#enterIss'); await p.wait_for_timeout(2500)
        check(await p.evaluate("document.getElementById('v-sats').classList.contains('act')"), 'Track the ISS opens the satellites view')
        check(len((await p.inner_text('#issOver')).strip()) > 4, 'ISS panel names what it is over')
        check(not p.errors, f'no script errors while navigating {p.errors[:1]}')
        await c.close()

        print('Data feeds unavailable')
        c, p = await open_page(b)
        await p.route('**/api/**', lambda r: r.abort()); await p.reload(wait_until='domcontentloaded'); await booted(p)
        txt = await p.inner_text('#introStatus')
        check('Live orbital data' not in txt, f'status does not claim live data when feeds fail ("{txt.strip()}")')
        check(not p.errors, 'no script errors with feeds down')
        await c.close()

        print('Reduced motion')
        c, p = await open_page(b, reduced_motion='reduce'); await booted(p)
        check(not p.errors, 'no script errors with reduced motion')
        await c.close()
        await b.close()

        print('No WebGL')
        b2 = await pw.chromium.launch(executable_path=CHROME, args=['--disable-webgl', '--disable-3d-apis'])
        c = await b2.new_context(bypass_csp=True); p = await c.new_page(); await p.goto(BASE, wait_until='domcontentloaded'); await p.wait_for_timeout(1500)
        check(await p.locator('#nogl').is_visible(), 'explains that WebGL is needed instead of showing a blank page')
        await b2.close()

    print(f'\n{len(failures)} failure(s)')
    sys.exit(1 if failures else 0)

asyncio.run(main())
