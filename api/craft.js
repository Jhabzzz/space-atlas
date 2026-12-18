// Live spacecraft positions from NASA JPL Horizons (https://ssd-api.jpl.nasa.gov/doc/horizons.html).
// For each craft: its position around the Sun (ecliptic of J2000, AU) now and one day later,
// plus Earth's, so the page can show real distances from the Sun and from Earth and how fast
// that distance is changing. Cached at the CDN for an hour; a failure is never cached.
import { guard } from './_lib/guard.js';
const CRAFT = {
  'Voyager 1': '-31', 'Voyager 2': '-32', 'New Horizons': '-98', 'Parker Solar Probe': '-96',
  'Juno': '-61', 'Europa Clipper': '-159', 'JUICE': '-28', 'Psyche': '-255', 'Lucy': '-49',
  'BepiColombo': '-121', 'JWST': '-170',
};
const AU_KM = 149597870.7;
const q = v => `'${v}'`;
function stamp(d){ return d.toISOString().slice(0,16).replace('T',' '); }
async function vectors(id, t0, t1){
  const p = new URLSearchParams({ format:'json', COMMAND:q(id), OBJ_DATA:q('NO'), MAKE_EPHEM:q('YES'), EPHEM_TYPE:q('VECTORS'),
    CENTER:q('500@10'), START_TIME:q(stamp(t0)), STOP_TIME:q(stamp(t1)), STEP_SIZE:q('1d'), TIME_TYPE:q('UT'),
    OUT_UNITS:q('AU-D'), REF_PLANE:q('ECLIPTIC'), REF_SYSTEM:q('ICRF'), VEC_TABLE:q('1'), CSV_FORMAT:q('YES') });
  const ctl = new AbortController(); const tm = setTimeout(()=>ctl.abort(), 9000);
  try{
    const r = await fetch('https://ssd.jpl.nasa.gov/api/horizons.api?'+p, { headers:{'User-Agent':'orbitals (vercel)'}, signal:ctl.signal });
    if(!r.ok) throw new Error('horizons '+r.status);
    const txt = (await r.json()).result || '';
    const name = ((txt.match(/Target body name:\s*(.+?)\s*\{source/)||txt.match(/Target body name:\s*(.+)/)||[])[1] || '').trim();
    const body = txt.split('$$SOE')[1]; if(!body) throw new Error('no ephemeris: '+txt.slice(0,160).replace(/\s+/g,' '));
    const rows = body.split('$$EOE')[0].trim().split(/\r?\n/).map(l=>l.split(',').map(s=>s.trim()));
    const xyz = rows.map(c=>[+c[2],+c[3],+c[4]]);
    if(xyz.length<2 || xyz.flat().some(n=>!Number.isFinite(n))) throw new Error('bad rows');
    return { name, xyz };
  } finally { clearTimeout(tm); }
}
// Horizons is a shared public service that answers 503 when asked too fast: two at a time, retry once after a pause
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function withRetry(fn){ try{ return await fn(); } catch(e){ if(!/503|429|abort/i.test(String(e.message||e))) throw e; await sleep(1500); return fn(); } }
async function pool(items, n, fn){ const out=new Array(items.length); let i=0;
  await Promise.all(Array.from({length:n}, async()=>{ while(i<items.length){ const k=i++; out[k]=await fn(items[k]).then(v=>({ok:v}),e=>({err:String(e.message||e)})); } }));
  return out; }
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export default async function handler(req,res){
  if(!guard(req,res)) return;
  const t0 = new Date(); t0.setUTCSeconds(0,0); const t1 = new Date(t0.getTime()+864e5);
  const names = Object.keys(CRAFT);
  const [earth, ...rest] = await pool(['399', ...names.map(n=>CRAFT[n])], 2, id=>withRetry(()=>vectors(id,t0,t1)));
  if(!earth.ok){ res.setHeader('Cache-Control','no-store'); return res.status(503).json({ error:'Earth: '+earth.err }); }
  const E = earth.ok.xyz; const craft = {}; const errors = {};
  names.forEach((n,i)=>{ const r=rest[i]; if(!r.ok){ errors[n]=r.err; return; }
    const [a,b] = r.ok.xyz, au = Math.hypot(...a);
    craft[n] = { horizonsName:r.ok.name, id:CRAFT[n],
      lon: (Math.atan2(a[1],a[0])*180/Math.PI+360)%360, lat: Math.asin(a[2]/au)*180/Math.PI, au,
      earthKm: dist(a,E[0])*AU_KM,
      earthKms: (dist(b,E[1])-dist(a,E[0]))*AU_KM/86400,     // average over the next day
      sunKms: (Math.hypot(...b)-au)*AU_KM/86400 }; });
  const ok = Object.keys(craft).length > 0;
  const complete = Object.keys(errors).length===0;
  // a complete answer is kept for an hour; a partial one only 5 minutes, so missing craft are retried soon
  res.setHeader('Cache-Control', !ok? 'no-store' : complete? 'public, s-maxage=3600, stale-while-revalidate=86400' : 'public, s-maxage=300');
  res.status(ok?200:503).json({ source:'NASA JPL Horizons', at:t0.toISOString(), craft, errors: Object.keys(errors).length? errors : undefined });
}
