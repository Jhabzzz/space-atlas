"""Build the website from source.

    python3 scripts/build.py

Reads   src/shell.html (page markup and styles), src/js/*.js, src/components/*.js, data/*
Writes  public/index.html        the page
        public/js/app.<hash>.js  all of the app's JavaScript in one file

The JavaScript is a separate file (not inline) so the site's Content Security Policy can
allow scripts from this site only. The hash in its name changes whenever the code or the
data snapshot changes, so browsers never run a stale copy.
"""
import hashlib, json, os, glob, shutil, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(*p): return open(os.path.join(ROOT, *p), encoding='utf-8').read()

# Order matters: later files use what earlier ones define.
APP = ['safe.js', 'rockets.js', 'core.js', 'cockpit.js', 'xray.js', 'earth.js', 'launch.js', 'hangar.js',
       'moon.js', 'solar.js', 'sats.js', 'theme.js', 'intro.js', 'tour.js', 'a11y.js', 'main.js']

snap = json.loads(rd('data', 'snapshot.json'))
# json.dumps of outside data: safe inside a .js file, and '<' is escaped anyway as a belt-and-braces measure
J = lambda v: json.dumps(v, ensure_ascii=False).replace('<', '\\u003c')
data = (rd('src', 'js', 'data.js').replace('__SNAP_UP__', J(snap['up'])).replace('__SNAP_PAST__', J(snap['past']))
        .replace('__SNAP_DATE__', str(snap['savedAt']).replace("'", '')))
parts = ['const LAND=' + rd('data', 'land.json') + ';', rd('src', 'js', 'safe.js'), data, rd('data', 'countries.js'),
         rd('src', 'js', 'geo.js'), rd('src', 'js', 'shim.js'), rd('src', 'components', 'blackhole.js'), rd('src', 'components', 'shader.js')]
parts += [rd('src', 'js', f) for f in APP if f != 'safe.js']
js = '\n'.join(parts) + '\n'
# The satellite worker is its own file (it runs in a Web Worker), named by its content hash.
wsrc = rd('src', 'workers', 'satworker.js'); wh = hashlib.sha256(wsrc.encode()).hexdigest()[:10]
os.makedirs(os.path.join(ROOT, 'public', 'js'), exist_ok=True)
for old in glob.glob(os.path.join(ROOT, 'public', 'js', 'satworker.*.js')): os.remove(old)
open(os.path.join(ROOT, 'public', 'js', f'satworker.{wh}.js'), 'w', encoding='utf-8').write(wsrc)
js = js.replace('__SATWORKER__', f'/js/satworker.{wh}.js')

# Minify with terser (pinned version) to roughly halve the download. Global names are kept, so nothing
# that refers to them breaks. If terser can't run (no Node.js), the readable version is shipped instead.
TERSER = 'terser@5.51.4'
def minify(src):
    npx = shutil.which('npx')
    if not npx or os.environ.get('NO_MINIFY'): return src, False
    try:
        r = subprocess.run([npx, '--yes', TERSER, '--compress', 'passes=2', '--mangle', '--ecma', '2020', '--comments', 'false'],
                           input=src.encode(), capture_output=True, timeout=240)
        if r.returncode == 0 and len(r.stdout) > 1000: return r.stdout.decode(), True
        print('terser failed, shipping unminified:', r.stderr.decode()[:300])
    except Exception as e: print('terser unavailable, shipping unminified:', e)
    return src, False
js, minified = minify(js)
h = hashlib.sha256(js.encode()).hexdigest()[:10]
outdir = os.path.join(ROOT, 'public', 'js')
os.makedirs(outdir, exist_ok=True)
for old in glob.glob(os.path.join(outdir, 'app.*.js')): os.remove(old)
open(os.path.join(outdir, f'app.{h}.js'), 'w', encoding='utf-8').write(js)
html = rd('src', 'shell.html').replace('__APP_JS__', f'/js/app.{h}.js')
assert '__' not in html.split('<body')[1].split('</body>')[0].replace('__proto__', ''), 'unreplaced placeholder in shell.html'
open(os.path.join(ROOT, 'public', 'index.html'), 'w', encoding='utf-8').write(html)
print(f'public/index.html and public/js/app.{h}.js rebuilt ({len(js)//1024} KB of JavaScript, {"minified" if minified else "not minified"})')
