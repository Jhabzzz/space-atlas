// Saves CelesTrak's active-satellite elements to public/data/tle.json (run by the
// satellite-elements GitHub Action). /api/tle serves this copy when CelesTrak refuses Vercel.
import { writeFileSync } from 'node:fs';
import { build } from '../api/_lib/tle.js';
const get = async g => { const r=await fetch(`https://celestrak.org/NORAD/elements/gp.php?GROUP=${g}&FORMAT=tle`,{headers:{'User-Agent':'orbitals (github action)'}});
  if(!r.ok) throw new Error(`CelesTrak ${g}: ${r.status}`); return r.text(); };
const [active, starlink] = [await get('active'), await get('starlink')];
const j = build(active, starlink, 'CelesTrak', new Date().toISOString());
if (j.count < 5000) throw new Error('Only '+j.count+' satellites, keeping the old copy');
writeFileSync('public/data/tle.json', JSON.stringify(j));
console.log(`Saved ${j.count} satellites (${[...j.cls].filter(c=>c==='S').length} Starlink)`);
