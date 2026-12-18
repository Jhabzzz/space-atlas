// Orbital elements (TLEs) for every active satellite, so the globe can show each satellite at its
// real position right now. The page computes positions itself (SGP4, in a Web Worker), so this
// list only needs refreshing every few hours. CelesTrak asks users not to download the same data
// more often than every 2 hours; this is cached for 6.
//
// CelesTrak often refuses the big "active" list to cloud servers that share addresses with many
// other sites. When it does, this serves the copy that a GitHub Action saves twice a day
// (public/data/tle.json, see .github/workflows/satellite-elements.yml). Positions computed
// from elements a few hours old are still accurate to a few kilometres.
import { guard } from './_lib/guard.js';
import { build } from './_lib/tle.js';

async function get(url, ms=25000){
  const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),ms);
  try{ const r=await fetch(url,{headers:{'User-Agent':'orbitals (vercel)'},signal:ctl.signal});
    if(!r.ok) throw new Error(url.split('/')[2]+' '+r.status); return r; }
  finally{ clearTimeout(tm); } }
const celestrak = g => get(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`).then(r=>r.text());

export default async function handler(req,res){
  if(!guard(req,res)) return;
  let body;
  try{
    const [active,starlink]=await Promise.all([celestrak('active'), celestrak('starlink').catch(()=> '')]);
    body=build(active, starlink, 'CelesTrak', new Date().toISOString());
  }catch(e){
    try{  // saved copy, served from this same site
      const host=process.env.VERCEL_PROJECT_PRODUCTION_URL||'orbitals-app.vercel.app';
      const j=await (await get(`https://${host}/data/tle.json`,15000)).json();
      if(!j||typeof j.tle!=='string'||typeof j.cls!=='string'||!(j.count>1000)) throw new Error('saved copy unusable');
      body={ source:'CelesTrak (saved copy)', fetchedAt:j.fetchedAt, count:j.count, cls:j.cls, tle:j.tle };
    }catch(e2){ res.setHeader('Cache-Control','no-store'); return res.status(503).json({ error:String(e.message||e)+'; '+String(e2.message||e2) }); }
  }
  res.setHeader('Cache-Control','public, s-maxage=21600, stale-while-revalidate=86400');
  return res.status(200).json(body);
}
