// Live records and official specs, from Launch Library 2, so numbers on the site never go stale:
//  - for each rocket in the hangar: launches, successes, failures, current success streak, booster
//    landings, first flight, and its height, diameter, liftoff mass and payload to LEO and GTO;
//  - the most-flown booster;
//  - launches so far this year, worldwide and by SpaceX.
// Five requests every 12 hours (two large rocket lists plus three small counts), well inside
// Launch Library 2's free limit. Failures are never cached.
import { guard } from './_lib/guard.js';

const BASE = 'https://ll.thespacedevs.com/2.3.0';
// Hangar rocket → Launch Library configuration ids. Records add up all listed variants; specs come
// from the first id (the variant the hangar model shows).
const ROCKETS = {
  falcon9:[164], falconheavy:[161], starship:[522,528], electron:[26], vulcan:[479,200,201,202,516],
  newglenn:[138], sls:[143], ariane6:[512,506,121,553], soyuz:[15,42,134,555], lm5:[128,123],
  lm2f:[84], lm2d:[17,176], pslv:[38], lvm3:[172], h3:[204,30,486,203],
};
async function get(path, ms=25000){
  const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),ms);
  try{ const r=await fetch(`${BASE}/${path}`,{headers:{'User-Agent':'orbitals (vercel)'},signal:ctl.signal}); if(!r.ok) throw new Error(path.split('?')[0]+' '+r.status); return await r.json(); }
  finally{ clearTimeout(tm); } }
const num = v => v===null||v===undefined||v===''||!Number.isFinite(+v) ? null : +v;

export default async function handler(req,res){
  if(!guard(req,res)) return;
  const year = new Date().getUTCFullYear(), from = `${year}-01-01T00:00:00Z`;
  const [c1,c2,top,all,sx] = await Promise.allSettled([
    get('launcher_configurations/?limit=100&mode=detailed&active=true'),
    get('launcher_configurations/?limit=100&offset=100&mode=detailed&active=true'),
    get('launchers/?is_placeholder=false&ordering=-flights&limit=1',15000),
    get(`launches/previous/?net__gte=${from}&limit=1&mode=list`,15000),
    get(`launches/previous/?net__gte=${from}&lsp__id=121&limit=1&mode=list`,15000),   // 121 = SpaceX
  ]);
  const cfg={}; [c1,c2].forEach(x=>(x.value?.results||[]).forEach(r=>{ cfg[r.id]=r; }));
  const rockets={};
  for(const [key,ids] of Object.entries(ROCKETS)){
    const rows=ids.map(i=>cfg[i]).filter(Boolean); if(!rows.length) continue;
    const s=rows[0], sum=f=>rows.reduce((a,r)=>a+(num(r[f])||0),0);
    rockets[key]={ name:s.full_name||s.name, launches:sum('total_launch_count'), successes:sum('successful_launches'), failures:sum('failed_launches'),
      streak:num(s.consecutive_successful_launches), landings:sum('successful_landings'), landingAttempts:sum('attempted_landings'),
      maiden: rows.map(r=>r.maiden_flight).filter(Boolean).sort()[0]||null,
      length:num(s.length), diameter:num(s.diameter), mass:num(s.launch_mass), leo:num(s.leo_capacity), gto:num(s.gto_capacity), thrust:num(s.to_thrust) };
  }
  const b=top.value?.results?.[0];
  const out={ source:'Launch Library 2 (The Space Devs)', fetchedAt:new Date().toISOString(), rockets,
    booster: b&&b.flights? { serial:b.serial_number||'', flights:num(b.flights), landings:num(b.successful_landings), last:b.last_launch_date||null } : null,
    year: { year, launches: num(all.value?.count), spacex: num(sx.value?.count) },
    errors: [c1,c2,top,all,sx].filter(x=>x.status==='rejected').map(x=>String(x.reason?.message||x.reason)) };
  const ok = Object.keys(rockets).length>0 || out.booster || out.year.launches!==null;
  res.setHeader('Cache-Control', ok? (out.errors.length? 'public, s-maxage=1800' : 'public, s-maxage=43200, stale-while-revalidate=86400') : 'no-store');
  res.status(ok?200:503).json(out);
}
