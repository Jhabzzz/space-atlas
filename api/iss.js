// ISS orbital elements (CelesTrak, NORAD 25544) and the crew on board (Launch Library 2).
import { guard } from './_lib/guard.js';
async function tle(){ const r=await fetch('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle'); if(!r.ok) throw new Error('celestrak '+r.status);
  const lines=(await r.text()).trim().split(/\r?\n/).map(s=>s.trim()); const l1=lines.find(s=>s.startsWith('1 ')), l2=lines.find(s=>s.startsWith('2 ')); if(!l1||!l2) throw new Error('no TLE'); return [l1,l2]; }
async function crew(){ const r=await fetch('https://ll.thespacedevs.com/2.3.0/space_stations/4/?mode=detailed',{headers:{'User-Agent':'orbitals (vercel)'}}); if(!r.ok) throw new Error('ll2 '+r.status);
  const j=await r.json(); const people=[]; const names=new Set();
  // The station record lists active expeditions without crew; each expedition record has the crew.
  const ex=await Promise.all((j.active_expeditions||[]).map(async e=>{ if(e.crew||e.id==null) return e;
    const x=await fetch(`https://ll.thespacedevs.com/2.3.0/expeditions/${e.id}/`,{headers:{'User-Agent':'orbitals (vercel)'}}); if(!x.ok) throw new Error('ll2 expedition '+x.status); return x.json(); }));
  ex.forEach(e=>(e.crew||[]).forEach(c=>{ const n=c.astronaut?.name; if(!n||names.has(n)) return; names.add(n);
    const a=c.astronaut||{}, im=a.image||null;
    people.push({name:n, agency:a.agency?.abbrev||a.agency?.name||'', agencyName:a.agency?.name||'', role:c.role?.role||'',
      nationality:(a.nationality||[]).map(x=>x.nationality_name||x.name).filter(Boolean).join(', '),
      // Photo exactly as Launch Library 2 publishes it, with its credit and license for attribution.
      photo: im&&(im.thumbnail_url||im.image_url)? { url: im.thumbnail_url||im.image_url, credit: im.credit||'', license: im.license?.name||'', licenseUrl: im.license?.link||'' } : null }); }));
  return { expedition: ex.map(e=>e.name).join(', '), people }; }
export default async function handler(req,res){
  if(!guard(req,res)) return;
  const [t,c]=await Promise.allSettled([tle(),crew()]);
  const ok=t.status==='fulfilled';
  // Cache only a response that has the orbit; a failure is never cached, so the CDN keeps the last good copy.
  const crewOk=c.status==='fulfilled'&&c.value.people.length>0;
  res.setHeader('Cache-Control', !ok? 'no-store' : crewOk? 'public, s-maxage=1800, stale-while-revalidate=86400' : 'public, s-maxage=120');
  res.status(ok?200:503).json({ fetchedAt:new Date().toISOString(),
    tle: t.status==='fulfilled'? t.value : null, tleError: t.status==='rejected'? String(t.reason) : undefined,
    crew: c.status==='fulfilled' && c.value.people.length? c.value : null, crewError: c.status==='rejected'? String(c.reason)+(c.reason?.cause?' ('+String(c.reason.cause)+')':'') : undefined });
}
