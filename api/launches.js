// Live launches from Launch Library 2 (The Space Devs).
// The CDN keeps a fresh copy for 10 minutes and keeps serving the last good copy for up to a day
// while it refreshes in the background, so visitors never wait on (or get blocked by) the API.
// If the main API is down or rate limited, the same data is read from The Space Devs' mirror.
import { guard } from './_lib/guard.js';
const SOURCES = [
  { name: 'Launch Library 2 (The Space Devs)', base: 'https://ll.thespacedevs.com/2.3.0/launches' },
  { name: 'Launch Library 2 mirror (The Space Devs)', base: 'https://lldev.thespacedevs.com/2.3.0/launches' },
];
function trim(r){ const p=r.pad||{}, loc=p.location||{}; const parts=(r.name||'').split(' | ');
  return { rocket:parts[0]||r.rocket?.configuration?.name||'Rocket', mission:parts.slice(1).join(' | ')||r.mission?.name||'Unknown',
    net:r.net, status:r.status?.abbrev||'TBD', provider:r.launch_service_provider?.name||'', pad:p.name||'',
    lat:+p.latitude, lon:+p.longitude, site:loc.name||'', cc:p.country?.alpha_2_code||loc.country_code||'',
    orbit:r.mission?.orbit?.abbrev||'', desc:(r.mission?.description||'').slice(0,400), webcast:!!r.webcast_live,
    booster:boosters(r), video:video(r) }; }
// First-stage boosters with their landing (detailed mode only): serial, flight number, planned or real outcome.
function boosters(r){ return (r.rocket?.launcher_stage||[]).slice(0,3).map(st=>{ const L=st.landing||null, loc=L&&(L.landing_location||L.location)||{};
  return { serial:st.launcher?.serial_number||'', flight:st.launcher_flight_number??null, reused:!!st.reused,
    landing: L? { attempt:L.attempt??null, success:L.success??null, type:L.type?.abbrev||'', place:loc.name||'', abbrev:loc.abbrev||'', km:Number.isFinite(+L.downrange_distance)&&L.downrange_distance!==null? +L.downrange_distance : null } : null }; }); }
// Best webcast link: an official one if listed, https only.
function video(r){ const v=(r.vid_urls||[]).filter(x=>/^https:\/\//i.test(x.url||''));
  const pick=v.find(x=>/\bofficial/i.test(x.type?.name||''))||v[0]; return pick? { url:pick.url, title:(pick.title||'').slice(0,140), official:/\bofficial/i.test(pick.type?.name||'') } : null; }
async function get(base, path){
  const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),20000);
  try{ const r=await fetch(`${base}/${path}`,{headers:{'User-Agent':'orbitals (vercel)'},signal:ctl.signal});
    if(!r.ok) throw new Error(`${r.status}`); const j=await r.json();
    return (j.results||[]).map(trim).filter(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)); }
  finally{ clearTimeout(tm); } }
export default async function handler(req,res){
  if(!guard(req,res)) return;
  const errors=[];
  for(const s of SOURCES){
    // detailed mode adds boosters, landings and webcast links; if it is too slow or fails, normal mode still gives the launches
    try{ const [up,past]=await Promise.all([get(s.base,'upcoming/?limit=60&mode=detailed').catch(()=>get(s.base,'upcoming/?limit=60&mode=normal')),
                                         get(s.base,'previous/?limit=40&mode=detailed').catch(()=>get(s.base,'previous/?limit=40&mode=normal'))]);
      if(!up.length) throw new Error('empty');
      res.setHeader('Cache-Control','public, s-maxage=600, stale-while-revalidate=86400');
      return res.status(200).json({source:s.name,mirror:s.base.includes('lldev'),fetchedAt:new Date().toISOString(),up,past}); }
    catch(e){ errors.push(`${s.name}: ${e.message||e}`); }
  }
  // Never cache a failure, so the CDN keeps the last good copy.
  res.setHeader('Cache-Control','no-store');
  res.status(503).json({error:errors.join('; ')});
}
