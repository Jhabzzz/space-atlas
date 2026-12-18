// Booster and webcast details for the nearest launches, from Launch Library 2's detailed mode:
// first-stage serial, flight number, landing type, site, downrange distance and outcome, plus the
// best webcast link. Detailed records are large (~50 KB each), so only the nearest 15 upcoming and
// 15 recent launches are fetched, and the answer is cached for 3 hours (landing plans change slowly).
import { guard } from './_lib/guard.js';
const BASE='https://ll.thespacedevs.com/2.3.0/launches';
async function get(path){ const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),25000);
  try{ const r=await fetch(`${BASE}/${path}`,{headers:{'User-Agent':'orbitals (vercel)'},signal:ctl.signal}); if(!r.ok) throw new Error(String(r.status)); return (await r.json()).results||[]; }
  finally{ clearTimeout(tm); } }
function boosters(r){ return (r.rocket?.launcher_stage||[]).slice(0,3).map(st=>{ const L=st.landing||null, loc=L&&(L.landing_location||L.location)||{};
  return { serial:st.launcher?.serial_number||'', flight:st.launcher_flight_number??null, reused:!!st.reused,
    landing: L? { attempt:L.attempt??null, success:L.success??null, type:L.type?.abbrev||'', place:loc.name||'', abbrev:loc.abbrev||'',
      km: L.downrange_distance!==null&&Number.isFinite(+L.downrange_distance)? +L.downrange_distance : null } : null }; }); }
// Prefer an official webcast ("Unofficial ..." must not count as official), https only.
function video(r){ const v=(r.vid_urls||[]).filter(x=>/^https:\/\//i.test(x.url||'')); const off=x=>/\bofficial/i.test(x.type?.name||'');
  const pick=v.find(off)||v[0]; return pick? { url:pick.url, title:(pick.title||'').slice(0,140), official:off(pick) } : null; }
export default async function handler(req,res){
  if(!guard(req,res)) return;
  const [up,past]=await Promise.allSettled([get('upcoming/?limit=15&mode=detailed'),get('previous/?limit=15&mode=detailed')]);
  const all=[...(up.value||[]),...(past.value||[])]; const byId={};
  all.forEach(r=>{ if(r.id) byId[r.id]={ booster:boosters(r), video:video(r) }; });
  const ok=all.length>0;
  res.setHeader('Cache-Control', ok? 'public, s-maxage=10800, stale-while-revalidate=86400' : 'no-store');
  res.status(ok?200:503).json({ source:'Launch Library 2 (The Space Devs)', fetchedAt:new Date().toISOString(), launches:byId,
    errors: [up,past].filter(x=>x.status==='rejected').map(x=>String(x.reason?.message||x.reason)) });
}
