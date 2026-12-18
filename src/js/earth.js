// ================= EARTH / LAUNCH GLOBE =================
VIEWS.earth = (()=>{
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(45,innerWidth/innerHeight,.01,2000);
  camera.position.set(0,1,3.6);
  const controls=new THREE.OrbitControls(camera,renderer.domElement);
  Object.assign(controls,{enableDamping:true,dampingFactor:.08,minDistance:1.15,maxDistance:16,enablePan:false,autoRotate:false,enabled:false});   // the globe holds still until you drag it
  const labels=new Labels(); scene.background=new THREE.Color(0x0f2238);
  scene.add(starField(1800,500,900,1.1));
  scene.add(new THREE.AmbientLight(0xffffff,.65)); const sun=new THREE.DirectionalLight(0xffffff,.8); sun.position.set(5,3,4); scene.add(sun);
  const R=1, globe=new THREE.Group(); scene.add(globe);
  // ---- the Earth: NASA Blue Marble by day, NASA Black Marble city lights at night, lit by the real Sun right now ----
  const texL=new THREE.TextureLoader(), tex=u=>{ const t=texL.load(u); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; };
  const earthU={ day:{value:tex('/earth/day-512.jpg')}, night:{value:null}, water:{value:null}, hasNight:{value:0}, sun:{value:new THREE.Vector3(1,0,0)} };
  // sharper textures replace the quick preview once they arrive
  texL.load('/earth/day-2048.jpg',t=>{ t.anisotropy=earthU.day.value.anisotropy; earthU.day.value=t; });
  texL.load('/earth/night-2048.jpg',t=>{ earthU.night.value=t; earthU.hasNight.value=1; });
  texL.load('/earth/water-1024.jpg',t=>{ earthU.water.value=t; });
  const earthMat=new THREE.ShaderMaterial({ uniforms:earthU,
    vertexShader:'#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vUv;varying vec3 vN;varying vec3 vW;void main(){vUv=uv;vN=normalize(normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
    fragmentShader:`#include <logdepthbuf_pars_fragment>
      uniform sampler2D day,night,water;uniform float hasNight;uniform vec3 sun;varying vec2 vUv;varying vec3 vN;varying vec3 vW;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 N=normalize(vN), V=normalize(cameraPosition-vW); float d=dot(N,sun);
        float dayAmt=smoothstep(-.12,.18,d);                         // soft twilight band along the terminator
        vec3 dc=texture2D(day,vUv).rgb; vec3 lit=dc*(.18+.95*max(d,0.));
        float w=hasNight>0.? texture2D(water,vUv).r : 0.;            // glint of sunlight on the oceans
        lit+=vec3(1.,.95,.85)*pow(max(dot(reflect(-sun,N),V),0.),28.)*w*.45*step(0.,d);
        vec3 nc=hasNight>0.? texture2D(night,vUv).rgb*vec3(1.,.82,.55)*1.25 : vec3(0.);
        vec3 col=mix(nc+dc*.035,lit,dayAmt);
        float rim=pow(1.-max(dot(N,V),0.),3.);                       // thin blue haze at the edge, on the day side
        col=mix(col,vec3(.45,.65,1.),rim*.55*smoothstep(-.2,.4,d));
        gl_FragColor=vec4(col,1.);
      }`});
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(R,96,96),earthMat));
  globe.add(atmosphere(R*1.06,[.35,.58,1],3.2,1.25));
  // where the Sun is overhead right now (accurate to a fraction of a degree, plenty for day and night)
  function subsolar(date){ const n=(date-Date.UTC(2000,0,1,12))/864e5, rad=Math.PI/180;
    const L=(280.46+.9856474*n)%360, g=(357.528+.9856003*n)%360*rad, lam=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*rad, eps=(23.439-4e-7*n)*rad;
    const dec=Math.asin(Math.sin(eps)*Math.sin(lam)), ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam))/rad, gmst=(280.46061837+360.98564736629*n)%360;
    let lon=ra-gmst; lon=((lon+540)%360)-180; return {lat:dec/rad,lon}; }
  function updateSun(){ const s=subsolar(new Date()); earthU.sun.value.copy(ll2v(s.lat,s.lon,1).normalize()); }
  updateSun();
  const gridLines=new THREE.Group(); globe.add(gridLines); gridLines.visible=false;
  { const m=new THREE.LineBasicMaterial({color:0xcfe0ff,transparent:true,opacity:.18});
    for(let lat=-60;lat<=60;lat+=30){ const pts=[]; for(let lon=-180;lon<=180;lon+=4) pts.push(ll2v(lat,lon,R*1.0008)); gridLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m)); }
    for(let lon=-180;lon<180;lon+=30){ const pts=[]; for(let lat=-90;lat<=90;lat+=4) pts.push(ll2v(lat,lon,R*1.0008)); gridLines.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m)); } }

  // ---- place names: countries (Natural Earth borders), oceans, and the latitude/longitude grid ----
  const geoLayer=new THREE.Group(), gridLayer=new THREE.Group(); globe.add(geoLayer); globe.add(gridLayer);
  const at=(lat,lon,r=R*1.002,grp=geoLayer)=>{ const o=new THREE.Object3D(); o.position.copy(ll2v(lat,lon,r)); grp.add(o); return o; };
  const geoItems=[];
  GEO.list.filter(c=>c.area>=15000).forEach(c=>{ const tier=c.area>1.5e6?0: c.area>3e5?1: c.area>6e4?2:3;
    const it=labels.add(c.name, at(c.lat,c.lon), {cls:'geo t'+tier, hideBehind:true, prio:c.area}); it.tier=tier; it.geo=true; geoItems.push(it); });
  [['Pacific Ocean',5,-150],['Pacific Ocean',-25,-120],['Pacific Ocean',25,165],['Atlantic Ocean',28,-42],['Atlantic Ocean',-22,-15],
   ['Indian Ocean',-22,78],['Southern Ocean',-62,40],['Southern Ocean',-62,-120],['Arctic Ocean',82,-30]].forEach(([n,la,lo])=>{
    const it=labels.add(n, at(la,lo), {cls:'geo ocean', hideBehind:true, prio:2e7}); it.tier=0; it.geo=true; geoItems.push(it); });
  const fmtGridLat=v=>v===0?'Equator 0°':Math.abs(v)+'° '+(v>0?'N':'S'), fmtGridLon=v=>(v===0?'0° Greenwich':v===180||v===-180?'180°':Math.abs(v)+'° '+(v>0?'E':'W'));
  const latAnchors=[-60,-30,0,30,60].map(la=>{ const o=new THREE.Object3D(); gridLayer.add(o); const it=labels.add(fmtGridLat(la),o,{cls:'grid',hideBehind:true,prio:5e7}); it.gridLat=la; return {o,la,it}; });
  const lonAnchors=[]; for(let lo=-150;lo<=180;lo+=30){ const o=new THREE.Object3D(); gridLayer.add(o); const it=labels.add(fmtGridLon(lo),o,{cls:'grid',hideBehind:true,prio:5e7}); lonAnchors.push({o,lo,it}); }
  // keep grid labels on the lines nearest the middle of the view
  function placeGrid(){ const c=v2ll(camera.position.clone().applyMatrix4(new THREE.Matrix4().copy(globe.matrixWorld).invert()));
    const lo0=Math.round((c.lon-15)/30)*30+15, la0=Math.max(-45,Math.min(45,Math.round((c.lat-15)/30)*30+15));
    latAnchors.forEach(a=>a.o.position.copy(ll2v(a.la,lo0,R*1.003))); lonAnchors.forEach(a=>a.o.position.copy(ll2v(la0,a.lo,R*1.003))); return c; }

  // ---- satellites: every active satellite at its real position right now ----
  // Orbital elements come from CelesTrak (/api/tle); a Web Worker runs SGP4 for all of them once a
  // second, in real time. Colours: Starlink, other low orbit, navigation (GPS etc.), geostationary.
  const satLayer=new THREE.Group(); scene.add(satLayer);
  const SAT_COL={S:[.5,.56,.7],L:[.55,.75,1],M:[.55,.75,1],G:[.55,.75,1],O:[.55,.75,1]};
  const satDot=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32; const x=c.getContext('2d'); const g=x.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.45,'rgba(255,255,255,.9)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); })();
  let satPts=null, satWorker=null, satBusy=false, satLast=0, satState='idle';
  const SAT_COUNTS={S:0,L:0,M:0,G:0,O:0};
  async function loadSatellites(){ if(satState!=='idle') return; satState='loading'; renderLegend();
    try{ const j=await getJSON('/api/tle',40000); if(!j||typeof j.tle!=='string'||typeof j.cls!=='string') throw 0;
      const n=Math.min(j.cls.length, Math.floor(j.tle.split('\n').length/2));
      const pos=new Float32Array(n*3), col=new Float32Array(n*3);
      for(let i=0;i<n;i++){ const k=SAT_COL[j.cls[i]]?j.cls[i]:'O'; SAT_COUNTS[k]++; col.set(SAT_COL[k],i*3); }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(pos,3)); g.setAttribute('color',new THREE.BufferAttribute(col,3));
      satPts=new THREE.Points(g,new THREE.PointsMaterial({size:2.6*Math.min(2,window.devicePixelRatio||1),sizeAttenuation:false,vertexColors:true,map:satDot,transparent:true,opacity:.95,depthWrite:false,alphaTest:.05}));
      satPts.frustumCulled=false; satLayer.add(satPts);
      STATS[0]={v:n.toLocaleString(),k:'Active satellites',s:'CelesTrak'}; STATS[1]={v:SAT_COUNTS.S.toLocaleString(),k:'of them Starlink',s:'CelesTrak'}; renderStats();
      { const L=j.tle.split('\n'); for(let i=0;i+1<L.length;i+=2) if(L[i].slice(2,7).trim()==='48274'){ try{ tgRec=satellite.twoline2satrec(L[i],L[i+1]); }catch(e){} break; } }
      satWorker=new Worker('__SATWORKER__');
      satWorker.onmessage=e=>{ const m=e.data; if(m.type==='ready'){ satState='live'; renderLegend(); tickSats(true); }
        else if(m.type==='pos'){ satBusy=false; const a=satPts.geometry.attributes.position; a.array.set(m.pos.subarray(0,a.array.length)); a.needsUpdate=true; } };
      satWorker.onerror=()=>{ satState='error'; renderLegend(); };
      satWorker.postMessage({type:'init',tle:j.tle});
    }catch(e){ satState='error'; renderLegend(); } }
  function tickSats(force){ if(!satWorker||satState!=='live'||satBusy||!satLayer.visible) return; const now=Date.now(); if(!force&&now-satLast<1000) return; satLast=now; satBusy=true; satWorker.postMessage({type:'tick',t:now}); }
  // legend: what the colours mean, how many there are, and that it's live
  function renderLegend(){ const el=$('eLegend'); if(!el) return; const f=v=>v.toLocaleString();
    const sats = satState==='live'? `<li><i style="--c:#808fb3"></i>Starlink <b>${f(SAT_COUNTS.S)}</b></li><li><i style="--c:#8cbfff"></i>Other satellites <b>${f(SAT_COUNTS.L+SAT_COUNTS.M+SAT_COUNTS.G+SAT_COUNTS.O)}</b></li>`
      : satState==='loading'? '<li class="dim">Loading live satellites…</li>' : satState==='error'? '<li class="dim">Live satellites unavailable right now</li>' : '';
    el.innerHTML=`<ul><li><i class="pin" style="--c:#f2a516"></i>Upcoming launch</li><li><i class="pin" style="--c:#3f7fd1"></i>Recent launch</li><li><i class="pin" style="--c:#9a6fd0"></i>Milestone</li><li><i style="--c:#ff5a46"></i>Space stations</li>${sats}</ul>
`; }
  // ring labels
  // stations
  const stations=new THREE.Group(); scene.add(stations);
  // Tiangong: real position from its orbital elements (CelesTrak), like the ISS
  const tgSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,255,255,1)','rgba(255,195,90,.9)','rgba(255,170,60,0)'),transparent:true,depthWrite:false})); tgSpr.scale.set(.07,.07,1); tgSpr.visible=false; stations.add(tgSpr);
  labels.add('Tiangong, live',tgSpr,{cls:'small',hideBehind:true});
  let tgRec=null;   // set from the live satellite list (Tianhe core module, catalog 48274)
  function tgUpdate(){ if(!tgRec) return; const pv=satellite.propagate(tgRec,new Date()); if(!pv||!pv.position) return;
    const g=satellite.eciToGeodetic(pv.position,satellite.gstime(new Date())); tgSpr.position.copy(ll2v(g.latitude*180/Math.PI,satellite.degreesLong(g.longitude),R+g.height/6371)); tgSpr.visible=true; }
  // ISS: real position from its orbital elements (altitude exaggerated 3x on this globe)
  const issSpr=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture('rgba(255,255,255,1)','rgba(255,90,70,.9)','rgba(207,59,45,0)'),transparent:true,depthWrite:false})); issSpr.scale.set(.09,.09,1); stations.add(issSpr);
  const issLine=new THREE.Line(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xff5a46,transparent:true,opacity:.75})); stations.add(issLine);
  labels.add('ISS, live',issSpr,{cls:'iss',hideBehind:true,onClick:()=>show('sats','iss')});
  let issLineT=0;
  function issUpdate(){ const s=issAt(new Date()); if(!s) return; issSpr.position.copy(ll2v(s.lat,s.lon,R+s.h/6371));
    if(Date.now()-issLineT>60000){ issLineT=Date.now(); const pts=[]; for(let m=-47;m<=47;m+=1){ const q=issAt(new Date(Date.now()+m*6e4)); if(q) pts.push(ll2v(q.lat,q.lon,R+q.h/6371)); } issLine.geometry.dispose(); issLine.geometry=new THREE.BufferGeometry().setFromPoints(pts); } }

  // ---- launch pads ----
  const padGroup=new THREE.Group(); globe.add(padGroup); const pickables=[]; let sites=[];
  const COL={up:0xf2a516,past:0x3f7fd1,hist:0x9a6fd0};
  let filter='up', query='', selected=null, list=[];
  const trajLine=new THREE.Group(); globe.add(trajLine);
  function visibleLaunches(){ const src = filter==='up'?DATA.up: filter==='past'?DATA.past: filter==='hist'?DATA.hist: [...DATA.up,...DATA.past,...DATA.hist];
    return src.filter(l=>!query||[l.rocket,l.mission,l.provider,l.site,l.cc,l.pad,l.orbit].join(' ').toLowerCase().includes(query)); }
  function buildPads(){ padGroup.clear(); pickables.length=0; labels.items.filter(i=>i.isPad).forEach(i=>i.el.remove()); labels.items=labels.items.filter(i=>!i.isPad);
    const map=new Map(); list.forEach(l=>{ const k=l.lat.toFixed(1)+','+l.lon.toFixed(1); if(!map.has(k)) map.set(k,{lat:l.lat,lon:l.lon,site:l.site,items:[]}); map.get(k).items.push(l); });
    sites=[...map.values()];
    sites.forEach(s=>{ const kinds=new Set(s.items.map(i=>i.kind)); const kind=kinds.has('up')?'up':kinds.has('past')?'past':'hist';
      const p=ll2v(s.lat,s.lon,R*1.004);
      // a crisp pin: coloured dot with a dark outline, readable on both day and night sides
      const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:PIN_TEX,color:COL[kind],transparent:true,depthWrite:false,depthTest:true}));
      const sc=.026+Math.min(s.items.length,8)*.0022; spr.position.copy(p); spr.scale.set(sc,sc,1); spr.userData={site:s,base:sc}; padGroup.add(spr); pickables.push(spr);
      const anchor=new THREE.Object3D(); anchor.position.copy(p.clone().multiplyScalar(1.012)); padGroup.add(anchor);
      if(s.items.length>=2||sites.length<14){ const short=s.site.split(',')[0].replace('Satellite Launch Center','').replace('Space Launch Site','').trim(); const it=labels.add(esc(short),anchor,{cls:'small',hideBehind:true}); it.isPad=true; }
    });
    placeNext(); }
  // the next launch gets a slow radar ping and a label with its countdown, so first-time visitors see where to look
  const PIN_TEX=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d');
    x.beginPath(); x.arc(32,32,30,0,7); x.fillStyle='rgba(6,12,22,.85)'; x.fill(); x.beginPath(); x.arc(32,32,22,0,7); x.fillStyle='#fff'; x.fill(); return new THREE.CanvasTexture(c); })();
  const RING_TEX=(()=>{ const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'); x.beginPath(); x.arc(64,64,58,0,7); x.lineWidth=6; x.strokeStyle='#fff'; x.stroke(); return new THREE.CanvasTexture(c); })();
  const ping=new THREE.Sprite(new THREE.SpriteMaterial({map:RING_TEX,color:0xf2a516,transparent:true,depthWrite:false})); ping.visible=false;
  const nextAnchor=new THREE.Object3D(); let nextItem=null, nextL=null;
  function placeNext(){ if(!ping.parent) globe.add(ping); if(!nextAnchor.parent) globe.add(nextAnchor);
    nextL=nextLaunch(); const same=l=>l===nextL||(l.id&&l.id===nextL.id)||(l.net===nextL.net&&l.mission===nextL.mission); const show=nextL&&(filter==='up'||filter==='all')&&list.some(same);
    ping.visible=!!show; if(nextItem){ nextItem.el.remove(); labels.items=labels.items.filter(i=>i!==nextItem); nextItem=null; }
    if(!show) return; const p=ll2v(nextL.lat,nextL.lon,R*1.004); ping.position.copy(p); nextAnchor.position.copy(p.clone().multiplyScalar(1.03));
    nextItem=labels.add('',nextAnchor,{cls:'nextchip',hideBehind:true,prio:1e12,onClick:()=>select(nextL)}); updateNextChip(); }
  function updateNextChip(){ if(!nextItem||!nextL) return; const ms=new Date(nextL.net)-Date.now();
    nextItem.el.innerHTML=`<span class="k">${ms>0?'Next launch':'Launching now'}</span><b>${esc(nextL.mission)}</b><span class="cd">${ms>0?fmtCd(ms):'Liftoff window open'}</span>`; }
  function stat(l){ if(l.kind==='hist') return 'Milestone'; if(l.kind==='past') return l.status==='Failure'?'Failure':'Success';
    const dt=new Date(l.net)-Date.now(); if(l.status==='Success') return 'Success'; if(dt<=0&&dt>-15*6e4) return 'Launching'; if(dt<-15*6e4) return 'Past T-0'; return l.status; }
  const LAMP={Go:'go',TBC:'amber',TBD:'',Success:'blue',Failure:'red',Milestone:'violet',Launching:'live','Past T-0':''};
  const STXT={Go:'Go',TBC:'To be confirmed',TBD:'Date not set',Success:'Success',Failure:'Failure',Milestone:'Milestone',Launching:'Launching now','Past T-0':'Awaiting result'};
  const lampOf=s=>`<span class="lamp ${LAMP[s]||''}">${STXT[s]||s}</span>`;
  function when(l){ const d=new Date(l.net); if(l.kind==='hist') return d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'});
    if(l.status==='TBD') return 'NET '+d.toLocaleDateString(undefined,{month:'short',year:'numeric'});
    return d.toLocaleString(undefined,{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}); }
  function renderList(){ const el=$('eList'); $('eCount').textContent=list.length+' listed';
    el.innerHTML=list.map((l,i)=>{ const s=stat(l), ms=new Date(l.net)-Date.now(); const cd = l.kind==='up'&&ms>0&&l.status!=='TBD';
      return `<div class="row ${selected===l?'sel':''}" data-i="${i}">${photo(l.image,'','thumb')}<div class="main"><div class="t2">${l.mission}</div><div class="t1">${l.rocket} · ${shortProv(l.provider)}</div>
      <div class="t3">${flag(l.cc)}${shortSite(l.site)}</div>${cd?`<div class="cd" data-cd="${i}">${fmtCd(ms)}</div>`:`<div class="t3">${when(l)}</div>`}</div>${lampOf(s)}</div>`; }).join('') || '<div style="padding:20px 14px;color:var(--ink-2)">Nothing matches that search. Try a rocket name like Falcon, or a country code like CN.</div>'; }
  $('eList').addEventListener('click',e=>{ const it=e.target.closest('.row'); if(it) select(list[+it.dataset.i]); });
  $('eQ').addEventListener('input',e=>{ query=e.target.value.toLowerCase().trim(); refresh(); });
  document.querySelectorAll('#eSeg button').forEach(b=>b.onclick=()=>{ filter=b.dataset.f; document.querySelectorAll('#eSeg button').forEach(x=>x.classList.toggle('on',x===b)); refresh(); });
  function refresh(){ list=visibleLaunches(); if(filter!=='up'&&filter!=='all') list.sort((a,b)=>new Date(b.net)-new Date(a.net)); else if(filter==='up') list.sort((a,b)=>new Date(a.net)-new Date(b.net)); buildPads(); renderList(); }
  function nextLaunch(){ const now=Date.now(); return DATA.up.filter(l=>new Date(l.net)>now-15*6e4&&l.status!=='TBD'&&l.status!=='Success').sort((a,b)=>new Date(a.net)-new Date(b.net))[0]; }
  function renderNext(){ const n=nextLaunch(); if(!n){ $('eNext').style.display='none'; return; }
    const live = new Date(n.net)<=Date.now();
    $('eNext').innerHTML=`<div class="lbl">${live?'Launching now':'Next launch'}</div><div class="readout amber" id="eNextCd">${fmtCd(new Date(n.net)-Date.now())}</div>
      <h3 style="margin-top:8px">${n.mission}</h3><div class="lbl">${n.rocket} · ${flag(n.cc)}${shortSite(n.site)}</div>${photo(n.image||rocketPhoto(rocketKey(n.rocket)),n.rocket+', '+n.mission)}
      <button id="eNextGo" style="margin-top:8px">Show on the globe</button>`;
    $('eNextGo').onclick=()=>select(n); }
  // four headline numbers; the source of each is in its tooltip
  function renderStats(){ $('eStatGrid').innerHTML=[0,1,3,5].map(i=>STATS[i]).filter(Boolean).map(s=>`<div title="${s.s}"><div class="v">${s.v}</div><div class="k">${s.k}</div></div>`).join(''); }
  renderStats();

  let fly=null;
  function flyTo(lat,lon,dist){ fly={from:camera.position.clone(),to:ll2v(lat,lon,1).normalize().multiplyScalar(dist),t:0}; }
  function headingFor(l){ return /PO|SSO/.test(l.orbit)?Math.PI: Math.abs(l.lat)>40?Math.PI/3: Math.PI/2; }
  function drawTraj(l){ trajLine.clear(); const up=ll2v(l.lat,l.lon,1).normalize(); const north=new THREE.Vector3(0,1,0).sub(up.clone().multiplyScalar(up.y)).normalize(); const east=new THREE.Vector3().crossVectors(north,up).normalize();
    const az=headingFor(l); const head=north.clone().multiplyScalar(Math.cos(az)).add(east.clone().multiplyScalar(Math.sin(az))).normalize();
    const axis=new THREE.Vector3().crossVectors(up,head).normalize(); const pts=[];
    for(let i=0;i<=120;i++){ const p=i/120; const ang=p*1.6; const alt=.004+.06*Math.pow(Math.sin(Math.min(p*2.2,1)*Math.PI/2),1.4); pts.push(up.clone().applyAxisAngle(axis,ang).multiplyScalar(R+alt)); }
    const g=new THREE.BufferGeometry().setFromPoints(pts); trajLine.add(new THREE.Line(g,new THREE.LineDashedMaterial({color:0xff9a5a,dashSize:.02,gapSize:.012,transparent:true,opacity:.9}))); trajLine.children[0].computeLineDistances(); }
  function select(l){ selected=l; renderList(); const el=document.querySelector('#eList .row.sel'), box=$('eList'); if(el&&(el.offsetTop<box.scrollTop||el.offsetTop>box.scrollTop+box.clientHeight-60)) box.scrollTop=el.offsetTop-box.clientHeight/3;
    flyTo(l.lat,l.lon,2.7); drawTraj(l); const s=stat(l); const rk=ROCKETS[rocketKey(l.rocket)];
    const card=$('eCard'); card.style.display='block';
    card.innerHTML=`<button class="x" id="eX">Close</button><div class="lbl">${shortProv(l.provider)}</div><h2 style="margin-top:2px">${l.mission}</h2>
      <div class="meta">${l.rocket}${exactRocket(l.rocket)?`, ${rk.height} m tall`:''}</div>
      <div style="display:flex;gap:18px;flex-wrap:wrap;margin-top:8px;align-items:center">${lampOf(s)}<span class="meta" style="margin:0">${when(l)}</span><span class="meta" style="margin:0">${flag(l.cc)}${shortSite(l.site)}</span></div>
      ${photo(l.image||rocketPhoto(rocketKey(l.rocket)),l.rocket+', '+l.mission)}
      <div class="meta" style="margin-top:6px">Going to: ${l.orbitName||'Not announced'}</div>
      ${l.desc?`<div class="desc">${l.desc}</div>`:''}
      <div class="acts"><button class="go" id="eWatch">${l.kind==='past'?'Replay it (simulation)':'Preview it (simulation)'}</button><button id="eInspect">${exactRocket(l.rocket)?`Inspect the ${rk.name}`:(rocketKey(l.rocket)==='generic'?'See a typical small rocket':`See a similar rocket (${rk.name})`)}</button>${l.video&&/^https:\/\//i.test(l.video.url)?`<a class="vlink" href="${esc(l.video.url)}" target="_blank" rel="noopener noreferrer">${l.kind==='past'?'Watch the real launch':'Official webcast'} ↗</a>`:''}</div>`;
    $('eX').onclick=()=>{ card.style.display='none'; selected=null; trajLine.clear(); renderList(); };
    $('eWatch').onclick=()=>show('launch',l); $('eInspect').onclick=()=>show('hangar',rocketKey(l.rocket)); }

  const ray=new THREE.Raycaster();
  renderer.domElement.addEventListener('mousemove',e=>{ if(current!=='earth') return; ray.setFromCamera(pointer(e),camera); const h=ray.intersectObjects(pickables)[0];
    if(h){ const s=h.object.userData.site; const pl=GEO.placeAt(s.lat,s.lon);
      const f=s.items[0], more=s.items.length-1;
      showTip(e,`<div class="tipl">${photo(f.image,'','thumb')}<div><b>${esc(f.mission)}</b><br>${esc(f.rocket)}<br><span style="color:var(--dim)">${f.kind==='up'?'Launches '+when(f):f.kind==='past'?'Flew '+when(f):when(f)}</span></div></div><div style="margin-top:6px;color:var(--dim)">${esc(s.site.split(',')[0])}${more>0?` · ${more} more launch${more>1?'es':''} here`:''} · click for details</div>`); renderer.domElement.style.cursor='pointer'; } else { hideTip(); renderer.domElement.style.cursor=''; }
    const g=ray.intersectObject(globe.children[0])[0];
    if(g){ const ll=v2ll(globe.worldToLocal(g.point.clone())); hoverLL=ll; const now=performance.now(); if(now-lastHover>60){ lastHover=now; setReadout('Under your cursor',ll.lat,ll.lon); } }
    else if(hoverLL){ hoverLL=null; geoAcc=1; } });
  renderer.domElement.addEventListener('mouseleave',()=>{ hoverLL=null; geoAcc=1; });
  let lastHover=0;
  renderer.domElement.addEventListener('click',e=>{ if(current!=='earth') return; ray.setFromCamera(pointer(e),camera); const h=ray.intersectObjects(pickables)[0];
    if(h){ const s=h.object.userData.site; select(s.items[0]); } });
  controls.addEventListener('start',()=>{ fly=null; });
  $('lySat').onclick=e=>{ satLayer.visible=!satLayer.visible; e.target.classList.toggle('on',satLayer.visible); if(satLayer.visible){ loadSatellites(); tickSats(true); } };
  $('lyStn').onclick=e=>{ stations.visible=!stations.visible; e.target.classList.toggle('on',stations.visible); };
  $('lyGeo').onclick=e=>{ geoLayer.visible=!geoLayer.visible; e.target.classList.toggle('on',geoLayer.visible); };
  gridLayer.visible=false; $('lyGrid').onclick=e=>{ gridLayer.visible=!gridLayer.visible; gridLines.visible=gridLayer.visible; e.target.classList.toggle('on',gridLayer.visible); };

  let acc=0,time=0,geoAcc=1,hoverLL=null,sunAcc=0;
  const readout=$('eCoord');
  function setReadout(label,lat,lon){ if(!readout) return; const p=GEO.placeAt(lat,lon);
    readout.innerHTML=`<span class="k">${label}</span><span class="ll">${fmtLL(lat,lon)}</span><span class="pl ${p.water?'w':''}">${p.water?'Over the '+p.name:p.name}</span>`; }
  return { scene,camera,labels,
    init(){ refresh(); renderNext(); renderLegend(); const n=nextLaunch(); if(n) camera.position.copy(ll2v(n.lat+12,n.lon,1).normalize().multiplyScalar(3.2)); }, reload(){ refresh(); renderNext(); }, renderStats,
    show(){ controls.enabled=true; if(satState==='idle'&&satLayer.visible) setTimeout(loadSatellites,600); },
    hide(){ controls.enabled=false; labels.hide(); hideTip(); },
    update(dt){ time+=dt;
      if(fly){ fly.t=Math.min(fly.t+dt*1.1,1); const e=1-Math.pow(1-fly.t,3); const len=lerp(fly.from.length(),fly.to.length(),e); camera.position.copy(fly.from.clone().normalize().lerp(fly.to.clone().normalize(),e).normalize().multiplyScalar(len)); if(fly.t>=1) fly=null; }
      // live: satellites recomputed every second, ISS and Tiangong every frame, the Sun's position every 10 s
      tickSats(); if(stations.visible){ issUpdate(); tgUpdate(); } sunAcc+=dt; if(sunAcc>10){ sunAcc=0; updateSun(); }
      if(ping.visible){ const ph=(time%2.6)/2.6, k=.03+ph*.11; ping.scale.set(k,k,1); ping.material.opacity=.9*(1-ph); }
      
      const d=camera.position.length();
      labels.items.filter(i=>i.isPad).forEach(i=>i.visible=d<4.2);
      const maxD=[9,3.4,2.4,1.7]; geoItems.forEach(it=>it.visible=geoLayer.visible&&d<maxD[it.tier]);
      latAnchors.concat(lonAnchors).forEach(a=>a.it.visible=gridLayer.visible&&d<6);
      const c=placeGrid(); geoAcc+=dt; if(geoAcc>.25){ geoAcc=0; if(!hoverLL) setReadout('Centre of the view',c.lat,c.lon); }
      controls.update();
      acc+=dt; if(acc>1){ acc=0; document.querySelectorAll('#eList [data-cd]').forEach(el=>{ const l=list[+el.dataset.cd]; el.textContent=fmtCd(new Date(l.net)-Date.now()); }); const n=nextLaunch(), c=$('eNextCd'); if(n&&c) c.textContent=fmtCd(new Date(n.net)-Date.now()); if(n!==nextL) placeNext(); else updateNextChip(); }
    }, nextLaunch };
})();
