// Shared by /api/tle and scripts/fetch-tle.mjs: turns CelesTrak TLE text into the compact
// payload the globe uses. Names are dropped to keep the download small.
//
// Each satellite gets a one-letter class for colouring:
//   S = Starlink, L = other low Earth orbit, M = medium orbit (GPS, Galileo and other navigation),
//   G = geostationary, O = other (highly elliptical and everything else)
export function pairs(txt){ const L=String(txt||'').split(/\r?\n/), out=[];
  for(let i=0;i<L.length-1;i++) if(L[i].startsWith('1 ')&&L[i+1].startsWith('2 ')&&L[i].length>=68&&L[i+1].length>=68){ out.push([L[i].slice(0,69),L[i+1].slice(0,69)]); i++; }
  return out; }
const catno = l1 => l1.slice(2,7).trim();
export function build(activeTxt, starlinkTxt, source, fetchedAt){
  const sats=pairs(activeTxt), sl=new Set(pairs(starlinkTxt).map(p=>catno(p[0])));
  if(sats.length<1000) throw new Error('too few satellites: '+sats.length);
  let cls='';
  for(const [l1,l2] of sats){ const n=parseFloat(l2.slice(52,63)), e=parseFloat('0.'+l2.slice(26,33).trim());
    cls += sl.has(catno(l1))? 'S' : e>0.25? 'O' : n>=11? 'L' : n>=1.7&&n<=2.3? 'M' : n>=0.95&&n<=1.05? 'G' : 'O'; }
  return { source, fetchedAt, count:sats.length, cls, tle:sats.map(p=>p[0]+'\n'+p[1]).join('\n') };
}
