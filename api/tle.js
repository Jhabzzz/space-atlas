// Orbital elements (TLEs) for every active satellite, from CelesTrak, so the globe can show each
// satellite at its real position right now. The page computes positions itself (SGP4, in a Web
// Worker), so this list only needs refreshing every few hours. CelesTrak asks users not to
// download the same data more often than every 2 hours; this is cached for 6.
//
// Each satellite gets a one-letter class for colouring:
//   S = Starlink, L = other low Earth orbit, M = medium orbit (GPS, Galileo and other navigation),
//   G = geostationary, O = other (highly elliptical and everything else)
import { guard } from './_lib/guard.js';

async function tle(group){
  const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),25000);
  try{ const r=await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`,{headers:{'User-Agent':'orbitals (vercel)'},signal:ctl.signal});
    if(!r.ok) throw new Error('celestrak '+r.status); return await r.text(); }
  finally{ clearTimeout(tm); } }
// keep only well-formed line pairs (names are dropped to keep the download small)
function pairs(txt){ const L=txt.split(/\r?\n/), out=[];
  for(let i=0;i<L.length-1;i++) if(L[i].startsWith('1 ')&&L[i+1].startsWith('2 ')&&L[i].length>=68&&L[i+1].length>=68){ out.push([L[i].slice(0,69),L[i+1].slice(0,69)]); i++; }
  return out; }
const catno = l1 => l1.slice(2,7).trim();

export default async function handler(req,res){
  if(!guard(req,res)) return;
  try{
    const [active,starlink]=await Promise.all([tle('active'), tle('starlink').catch(()=> '')]);
    const sats=pairs(active), sl=new Set(pairs(starlink).map(p=>catno(p[0])));
    if(sats.length<1000) throw new Error('too few satellites: '+sats.length);
    let cls='';
    for(const [l1,l2] of sats){ const n=parseFloat(l2.slice(52,63)), e=parseFloat('0.'+l2.slice(26,33).trim());
      cls += sl.has(catno(l1))? 'S' : e>0.25? 'O' : n>=11? 'L' : n>=1.7&&n<=2.3? 'M' : n>=0.95&&n<=1.05? 'G' : 'O'; }
    res.setHeader('Cache-Control','public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).json({ source:'CelesTrak', fetchedAt:new Date().toISOString(), count:sats.length, cls, tle:sats.map(p=>p[0]+'\n'+p[1]).join('\n') });
  }catch(e){ res.setHeader('Cache-Control','no-store'); return res.status(503).json({ error:String(e.message||e) }); }
}
