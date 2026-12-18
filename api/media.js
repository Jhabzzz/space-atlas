// Photos for planets, spacecraft, Moon missions, rockets and the ISS, from Wikimedia Commons.
// Each subject maps to a Wikipedia article; its lead image is used only if it is a photo or
// render hosted on Wikimedia Commons, which accepts freely licensed files only. Logos (SVG),
// animations (GIF) and "fair use" files kept on Wikipedia itself are skipped.
// Every image comes with its author, license and a link to its Commons page, for the credit line.
// Cached for a week: these pictures rarely change.
import { guard } from './_lib/guard.js';

const SUBJECTS = {
  'planet:Mercury':'Mercury (planet)','planet:Venus':'Venus','planet:Earth':'Earth','planet:Mars':'Mars','planet:Jupiter':'Jupiter',
  'planet:Saturn':'Saturn','planet:Uranus':'Uranus','planet:Neptune':'Neptune','sun':'Sun','moon':'Moon','iss':'International Space Station',
  'craft:Voyager 1':'Voyager 1','craft:Voyager 2':'Voyager 2','craft:New Horizons':'New Horizons','craft:Juno':'Juno (spacecraft)',
  'craft:Europa Clipper':'Europa Clipper','craft:JUICE':'Jupiter Icy Moons Explorer','craft:Psyche':'Psyche (spacecraft)','craft:Lucy':'Lucy (spacecraft)',
  'craft:BepiColombo':'BepiColombo','craft:Parker Solar Probe':'Parker Solar Probe','craft:JWST':'James Webb Space Telescope',
  'craft:Perseverance & Curiosity':'Curiosity (rover)',
  'rocket:falcon9':'Falcon 9','rocket:falconheavy':'Falcon Heavy','rocket:starship':'SpaceX Starship','rocket:electron':'Rocket Lab Electron',
  'rocket:vulcan':'Vulcan Centaur','rocket:newglenn':'New Glenn','rocket:sls':'Space Launch System','rocket:ariane6':'Ariane 6','rocket:soyuz':'Soyuz-2',
  'rocket:lm5':'Long March 5','rocket:lm2f':'Long March 2F','rocket:lm2d':'Long March 2D','rocket:pslv':'Polar Satellite Launch Vehicle',
  'rocket:lvm3':'LVM3','rocket:h3':'H3 (rocket)','rocket:saturnv':'Saturn V',
  'sat:oneweb':'Eutelsat OneWeb','sat:amazon':'Amazon Leo','sat:iridium':'Iridium satellite constellation',
  'site:Luna 9':'Luna 9','site:Surveyor 1':'Surveyor 1','site:Apollo 11':'Apollo 11','site:Apollo 12':'Apollo 12','site:Luna 16':'Luna 16',
  'site:Luna 17 / Lunokhod 1':'Lunokhod 1','site:Apollo 14':'Apollo 14','site:Apollo 15':'Apollo 15','site:Apollo 16':'Apollo 16','site:Apollo 17':'Apollo 17',
  'site:Luna 24':'Luna 24','site:Chang’e 3 / Yutu':"Chang'e 3",'site:Chang’e 4 / Yutu-2':"Chang'e 4",'site:Chang’e 5':"Chang'e 5",
  'site:Chandrayaan-3':'Chandrayaan-3','site:SLIM':'Smart Lander for Investigating Moon','site:IM-1 Odysseus':'IM-1','site:Chang’e 6':"Chang'e 6",
  'site:Blue Ghost Mission 1':'Blue Ghost Mission 1','site:IM-2 Athena':'IM-2','site:Chang’e 7 (target)':"Chang'e 7",
};
const UA = { 'User-Agent': 'orbitals (https://orbitals-app.vercel.app; github.com/Jhabzzz)' };
const strip = h => String(h||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#0?39;/g,"'").replace(/&[a-z]+;/g,' ').replace(/\s+/g,' ').trim().slice(0,160);
async function api(host, params){
  const ctl=new AbortController(); const tm=setTimeout(()=>ctl.abort(),15000);
  try{ const r=await fetch(`https://${host}/w/api.php?`+new URLSearchParams({format:'json',formatversion:'2',...params}),{headers:UA,signal:ctl.signal});
    if(!r.ok) throw new Error(host+' '+r.status); return (await r.json()).query||{}; }
  finally{ clearTimeout(tm); } }
const chunks=(a,n)=>a.reduce((o,x,i)=>(i%n?o[o.length-1].push(x):o.push([x]),o),[]);

export default async function handler(req,res){
  if(!guard(req,res)) return;
  try{
    const keys=Object.keys(SUBJECTS); const fileOf={};
    for(const part of chunks([...new Set(Object.values(SUBJECTS))],45)){
      const q=await api('en.wikipedia.org',{action:'query',redirects:'1',prop:'pageimages',piprop:'name',titles:part.join('|')});
      const alias={}; [...(q.normalized||[]),...(q.redirects||[])].forEach(r=>alias[r.from]=r.to);
      (q.pages||[]).forEach(p=>{ if(p.pageimage) fileOf[p.title]=p.pageimage; });
      part.forEach(t=>{ let x=t; for(let i=0;i<3&&alias[x];i++) x=alias[x]; if(fileOf[x]) fileOf[t]=fileOf[x]; });
    }
    const files=[...new Set(Object.values(fileOf))].filter(f=>!/\.(svg|gif)$/i.test(f));
    const info={};
    for(const part of chunks(files,45)){
      const q=await api('commons.wikimedia.org',{action:'query',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'800',titles:part.map(f=>'File:'+f).join('|')});
      (q.pages||[]).forEach(p=>{ const ii=p.imageinfo&&p.imageinfo[0]; if(p.missing||!ii||!ii.thumburl) return;   // not on Commons → not freely licensed → skip
        const m=ii.extmetadata||{}; const lic=strip(m.LicenseShortName&&m.LicenseShortName.value);
        if(!lic) return;
        info[p.title.replace(/^File:/,'').replace(/ /g,'_')]={ src:ii.thumburl.split('?')[0],   // drop Wikimedia's tracking query
          w:ii.thumbwidth, h:ii.thumbheight, page:ii.descriptionurl,
          credit: strip(m.Artist&&m.Artist.value) || strip(m.Credit&&m.Credit.value) || 'Wikimedia Commons', license:lic,
          licenseUrl: /^https?:\/\//.test(m.LicenseUrl&&m.LicenseUrl.value||'')? m.LicenseUrl.value : '' }; });
    }
    const media={}; keys.forEach(k=>{ const f=fileOf[SUBJECTS[k]]; const i=f&&info[f.replace(/ /g,'_')]; if(i) media[k]=i; });
    res.setHeader('Cache-Control','public, s-maxage=604800, stale-while-revalidate=1209600');
    return res.status(200).json({ source:'Wikimedia Commons', fetchedAt:new Date().toISOString(), media });
  }catch(e){ res.setHeader('Cache-Control','no-store'); return res.status(503).json({ error:String(e.message||e) }); }
}
