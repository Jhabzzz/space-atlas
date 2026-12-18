// ================= SAFETY: outside data never becomes HTML =================
// Launch names, pads, descriptions and so on come from Launch Library 2, a third-party API,
// and parts of the page are drawn with innerHTML. So every string from outside is cleaned
// once, as it arrives, before anything can display it:
//  - angle brackets are removed, so no tag (<script>, <img onerror=…>) can ever be formed;
//  - control characters are removed and the length is capped.
// esc() is the full HTML escape for any other text inserted into markup.
function esc(t){ return String(t==null?'':t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function cleanText(v,max=600){ return String(v).replace(/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').slice(0,max); }
// A launch record from outside: strings cleaned, coordinates forced to numbers, country code letters only.
function cleanLaunch(l){ const o={}; if(!l||typeof l!=='object') return o;
  for(const k in l){ const v=l[k]; o[k]= typeof v==='string'? cleanText(v) : typeof v==='number'||typeof v==='boolean'? v : null; }
  o.id=String(l.id||'').replace(/[^A-Za-z0-9-]/g,'').slice(0,40);
  o.lat=+l.lat; o.lon=+l.lon; o.cc=String(l.cc||'').replace(/[^A-Za-z]/g,'').slice(0,3);
  // nested records from the API: rebuilt field by field, never passed through as-is
  o.booster = Array.isArray(l.booster)? l.booster.slice(0,3).map(b=>({ serial:cleanText(b&&b.serial||'',20), flight:Number.isFinite(+(b&&b.flight))&&b.flight!==null? +b.flight : null, reused:!!(b&&b.reused),
    landing: b&&b.landing? { attempt: b.landing.attempt===true? true : b.landing.attempt===false? false : null, success: b.landing.success===true? true : b.landing.success===false? false : null,
      type:cleanText(b.landing.type||'',12), place:cleanText(b.landing.place||'',80), abbrev:cleanText(b.landing.abbrev||'',20), km:Number.isFinite(+b.landing.km)&&b.landing.km!==null? +b.landing.km : null } : null })) : [];
  o.image = cleanImage(l.image);
  o.video = l.video&&/^https:\/\/[^\s"'<>]+$/i.test(l.video.url||'')? { url:String(l.video.url), title:cleanText(l.video.title||'',140), official:!!l.video.official } : null;
  return explainLaunch(o); }

// Launch Library leaves placeholders like "Unknown Payload", "TBD?" and "Details TBD." when an
// operator hasn't said what's flying. Replace them with plain sentences a visitor can understand.
const SECRET_CC={CN:'China',RU:'Russia',KP:'North Korea'};
function explainLaunch(o){
  const m=String(o.mission||''), d=String(o.desc||'').trim();
  const who = SECRET_CC[o.cc]? SECRET_CC[o.cc]+' hasn’t' : 'The operator hasn’t';
  if(/^unknown payload$/i.test(m)||/^tb[ad]$/i.test(m)){
    o.mission='Undisclosed payload';
    if(!d||/^details tb[ad]\.?$/i.test(d)) o.desc = who+' said what this rocket is carrying. '+(SECRET_CC[o.cc]?'Many of its launches carry government or military satellites, and the name usually comes out after launch.':'It usually becomes public closer to launch.');
  } else if(/\(unknown payload\)/i.test(m)) o.mission=m.replace(/\s*\(unknown payload\)/i,' (classified)');
  else if(/\s*(TB[AD]\??|\?)$/i.test(m)){ o.mission=m.replace(/\s*(TB[AD]\??|\?)$/i,''); o.desc=(d?d+' ':'')+'The exact group number hasn’t been announced.'; }
  o.mission=o.mission.replace(/\s*\([^)]*\?\)/g,'');            // "(Kosmos 2621?)": unconfirmed, leave it out
  if(!o.desc||/^details tb[ad]\.?$/i.test(String(o.desc).trim())) o.desc='No details published yet.';
  o.orbitName = ORBIT_NAMES[o.orbit] || (o.orbit&&o.orbit!=='N/A'? o.orbit : 'Not announced');
  return o; }
const ORBIT_NAMES={LEO:'Low Earth orbit',VLEO:'Very low Earth orbit',SSO:'Sun-synchronous orbit (passes over each place at the same time of day)',PO:'Polar orbit',MEO:'Medium Earth orbit',GTO:'On the way to geostationary orbit',GEO:'Geostationary orbit (stays over one spot)',HEO:'Highly elliptical orbit',MTO:'On the way to medium Earth orbit',ISS:'The International Space Station',Sub:'Suborbital: up to space and straight back down',TLI:'On the way to the Moon',Lunar:'Moon',Heliocentric:'Orbit around the Sun','ES-L1':'Sun–Earth L1 point, 1.5 million km away','ES-L2':'Sun–Earth L2 point, 1.5 million km away','Mars':'On the way to Mars'};

// Pictures may only come from the hosts the site trusts (Launch Library 2's image store and Wikimedia).
const IMG_HOSTS=/^https:\/\/(thespacedevs-prod\.nyc3\.digitaloceanspaces\.com|upload\.wikimedia\.org|thumb\.wikimedia\.org)\//i;
function cleanImage(i){ if(!i||typeof i!=='object') return null; const src=String(i.thumb||i.src||''), full=String(i.full||i.src||i.thumb||'');
  if(!IMG_HOSTS.test(src)||/["'<>\s]/.test(src)) return null;
  const link=u=>/^https:\/\/[^\s"'<>]+$/i.test(String(u||''))? String(u) : '';
  return { src, full: IMG_HOSTS.test(full)&&!/["'<>\s]/.test(full)? full : src, w:+i.w||0, h:+i.h||0, name:cleanText(i.name||'',120),
    credit:cleanText(i.credit||'',160), license:cleanText(i.license||'',60), licenseUrl:link(i.licenseUrl), page:link(i.page) }; }
// A credited photo. size: 'hero' (wide, in cards) or 'thumb' (small, in lists).
// Photos are served through Vercel's image service: resized to the size shown and converted to AVIF/WebP
// (often 10–50x smaller than the original). If that service fails, the error handler below falls back to
// the original file once.
const opt=(u,w)=>`/_vercel/image?url=${encodeURIComponent(u)}&w=${w}&q=70`;
function photo(m,alt,size='hero'){ if(!m) return '';
  if(size==='thumb') return `<img class="thumb" src="${esc(opt(m.src,128))}" data-orig="${esc(m.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="56" height="56">`;
  const lic = m.license? (m.licenseUrl? `<a href="${esc(m.licenseUrl)}" target="_blank" rel="noopener noreferrer">${esc(m.license)}</a>` : esc(m.license)) : '';
  const src = m.page? `<a href="${esc(m.page)}" target="_blank" rel="noopener noreferrer">${m.page.includes('wikimedia')?'Wikimedia Commons':'source'}</a>` : 'Launch Library 2';
  const big=m.full||m.src;
  return `<figure class="pic"><img src="${esc(opt(big,640))}" srcset="${esc(opt(big,384))} 384w, ${esc(opt(big,640))} 640w, ${esc(opt(big,960))} 960w" sizes="(max-width: 760px) 92vw, 340px" data-orig="${esc(big)}" alt="${esc(alt||m.name||'')}" loading="lazy" decoding="async" referrerpolicy="no-referrer"${m.w&&m.h?` width="${m.w}" height="${m.h}"`:''}>`
    +`<figcaption>${m.credit?'Photo: '+esc(m.credit)+' · ':''}${lic?lic+' · ':''}via ${src}</figcaption></figure>`; }
// Hide any picture that fails to load instead of showing a broken icon (no inline handlers: the CSP forbids them).
document.addEventListener('error',e=>{ const t=e.target; if(!(t&&t.tagName==='IMG'&&t.closest('.pic,.row'))) return;
  const o=t.dataset.orig; if(o&&IMG_HOSTS.test(o)&&!t.dataset.tried){ t.dataset.tried='1'; t.removeAttribute('srcset'); t.src=o; return; }
  const f=t.closest('figure'); (f||t).remove(); },true);
