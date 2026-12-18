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
  o.lat=+l.lat; o.lon=+l.lon; o.cc=String(l.cc||'').replace(/[^A-Za-z]/g,'').slice(0,3);
  return o; }
