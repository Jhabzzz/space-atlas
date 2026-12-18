import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','brand'))  # writes into brand/
"""Generates the Orbitals logo, wordmark, favicon and concept sheet.
Run: python3 brand/make_brand.py  (needs fonttools, brotli, cairosvg; font from @fontsource/instrument-serif)"""
import math, io, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
import cairosvg
FONT=sys.argv[1] if len(sys.argv)>1 else '/home/claude/fonts/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2'
AMBER='#FFB454'; INK='#F5F3EE'; VOID='#050505'; CHAR='#1B1A18'

def ell(cx,cy,rx,ry,rot): return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" transform="rotate({rot} {cx} {cy})"/>'

# --- Mark B (chosen): the photon ring is the O; the accretion disc crosses it,
#     passing in front below the centre and behind the hole above it.
def mark_b(col_ring, col_disc, uid='b', ring_w=1.0, disc_w=2.8, reach=29.5):
    # The O is the photon ring, heavier on top where the far side of the disc is bent over the hole.
    # The disc runs flat across, in front of the hole; the ring is broken where the disc passes it.
    import math
    R1, R2, dy = 17.0, 11.4, 2.2     # outer radius, inner radius, inner circle shifted down
    g = 2.2 + disc_w/2                              # half-height of the break in the ring
    def arc_band(a0, a1):
        # filled band between outer circle and shifted inner circle, between two y-cuts
        pts_o=[(32+R1*math.cos(t), 32+R1*math.sin(t)) for t in [a0+(a1-a0)*i/48 for i in range(49)]]
        return pts_o
    # build ring as polygon (outer arc) + (inner arc reversed), clipped to y<32-g (top) and y>32+g (bottom)
    def band(top):
        res=[]
        import numpy as _np
        ys = (lambda y: y < 32-g) if top else (lambda y: y > 32+g)
        outer=[(32+R1*math.cos(t),32+R1*math.sin(t)) for t in _np.linspace(0,2*math.pi,721)]
        inner=[(32+R2*math.cos(t),32+dy+R2*math.sin(t)) for t in _np.linspace(0,2*math.pi,721)]
        o=[p for p in outer if ys(p[1])]; i=[p for p in inner if ys(p[1])]
        # order: outer left->right along arc, inner back
        o.sort(key=lambda p: p[0]); i.sort(key=lambda p: -p[0])
        return 'M '+' L '.join(f'{x:.2f} {y:.2f}' for x,y in o+i)+' Z'
    return (f'<path d="{band(True)}" fill="{col_ring}"/><path d="{band(False)}" fill="{col_ring}"/>'
            f'<line x1="{32-reach}" y1="32" x2="{32+reach}" y2="32" stroke="{col_disc}" stroke-width="{disc_w}" stroke-linecap="round"/>')

def mark_a(c):  # trajectory forming an O, with the craft at the open end
    a0,a1=math.radians(-60),math.radians(250); r=20
    x0,y0=32+r*math.cos(a0),32+r*math.sin(a0); x1,y1=32+r*math.cos(a1),32+r*math.sin(a1)
    return f'<path d="M {x0:.2f} {y0:.2f} A {r} {r} 0 1 1 {x1:.2f} {y1:.2f}" fill="none" stroke="{c}" stroke-width="5" stroke-linecap="round"/><circle cx="{x0+6:.2f}" cy="{y0-4:.2f}" r="3.6" fill="{c}"/>'

def mark_c(c):  # celestial sphere crossed by an orbital path
    return f'<g fill="none" stroke="{c}" stroke-width="2.4"><circle cx="32" cy="32" r="17"/>{ell(32,32,6.5,17,0)}<line x1="15" y1="32" x2="49" y2="32"/></g><g fill="none" stroke="{c}" stroke-width="3.2">{ell(32,32,29,9,-28)}</g><circle cx="57" cy="20.5" r="3.4" fill="{c}"/>'

def svg(inner,w=64,h=64,bg=None,vb=None):
    b=f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb or f"0 0 {w} {h}"}" width="{w}" height="{h}">{b}{inner}</svg>'

# --- wordmark: "Orbitals" outlined from Instrument Serif
f=TTFont(FONT); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm
def word_paths(text,size):
    s=size/upm; x=0; out=[]; asc=f['hhea'].ascent
    hm=f['hmtx']
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs); gs[g].draw(pen)
        out.append(f'<path transform="translate({x:.2f} {asc*s:.2f}) scale({s:.5f} {-s:.5f})" d="{pen.getCommands()}"/>')
        x+=hm[g][0]*s
    return ''.join(out), x, (asc-f['hhea'].descent)*s
wp,ww,wh=word_paths('Orbitals',48)

open('orbitals-mark.svg','w').write(svg(mark_b(AMBER,INK)))
open('orbitals-mark-mono.svg','w').write(svg(mark_b('currentColor','currentColor')).replace('<svg ','<svg style="color:#111" '))
open('favicon.svg','w').write(svg(mark_b(AMBER,AMBER,'f',disc_w=4.6,reach=27)))
W=int(64+16+ww+4)
for name,ring,disc,text,bg in [('orbitals-logo-dark',AMBER,INK,INK,VOID),('orbitals-logo-light','#C2620A',CHAR,CHAR,'#F4F1EA')]:
    inner=f'<g>{mark_b(ring,disc,name[-4:])}</g><g transform="translate(80 {32-wh/2+3:.1f})" fill="{text}">{wp}</g>'
    open(name+'.svg','w').write(svg(inner,W,64,bg))
    open(name.replace('logo','logo-transparent')+'.svg','w').write(svg(inner,W,64))
open('orbitals-wordmark.svg','w').write(svg(f'<g fill="currentColor">{wp}</g>',int(ww)+2,int(wh)+2))

# concept sheet
cells=[('A  Trajectory O',mark_a(INK)),('B  Lensing ring (chosen)',mark_b(AMBER,INK,'s')),('C  Sphere + orbit',mark_c(INK))]
sheet=''.join(f'<g transform="translate({40+i*300} 40) scale(3)">{m}</g><text x="{40+i*300}" y="300" fill="#A1A1AA" font-family="sans-serif" font-size="16">{t}</text>'
             +f'<g transform="translate({40+i*300} 320)"><g transform="scale(.5)">{m}</g><g transform="translate(48 0) scale(.25)">{m}</g><g transform="translate(76 0) scale(.25)"><rect width="64" height="64" fill="#F4F1EA"/>{m.replace(INK,CHAR).replace(AMBER,"#C2620A")}</g></g>' for i,(t,m) in enumerate(cells))
open('concepts.svg','w').write(svg(sheet,940,380,VOID))
for n in ['concepts','orbitals-logo-dark','orbitals-logo-light','favicon']:
    cairosvg.svg2png(url=n+'.svg',write_to=n+'.png',output_width=None if n!='favicon' else 64)
cairosvg.svg2png(url='favicon.svg',write_to='apple-touch-icon.png',output_width=180,background_color=VOID)
cairosvg.svg2png(url='favicon.svg',write_to='favicon-32.png',output_width=32)
print('wordmark width',round(ww),'ok')
