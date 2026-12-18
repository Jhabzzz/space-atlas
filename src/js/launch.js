// ================= LAUNCH SIMULATOR =================
lazyView('launch', ()=>{   // built the first time this view is opened, see lazyView() in core.js
  const RE=6371000;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(50,innerWidth/innerHeight,.5,5e7);
  const controls=new THREE.OrbitControls(camera,renderer.domElement);
  Object.assign(controls,{enableDamping:true,dampingFactor:.1,enablePan:false,enabled:false,minDistance:10,maxDistance:4000});
  const labels=new Labels();
  // lights
  const hemi=new THREE.HemisphereLight(0xbcd7ff,0x4a4030,.75); scene.add(hemi);
  const sunL=new THREE.DirectionalLight(0xfff1dc,1.25); sunL.position.set(-3,5,4); scene.add(sunL);
  // sky dome (follows camera)
  const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color()},bot:{value:new THREE.Color()}},
    vertexShader:'#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader:'#include <logdepthbuf_pars_fragment>\nuniform vec3 top;uniform vec3 bot;varying vec3 vP;void main(){\n#include <logdepthbuf_fragment>\nfloat h=clamp(vP.y*1.6+.1,0.,1.);gl_FragColor=vec4(mix(bot,top,pow(h,.7)),1.);}'});
  const sky=new THREE.Mesh(new THREE.SphereGeometry(4e7,32,16),skyMat); scene.add(sky);
  const stars=starField(2500,3e7,3.5e7,1.4); scene.add(stars);
  // Earth pivot at planet centre
  const earthPivot=new THREE.Group(); scene.add(earthPivot);
  const earthTilt=new THREE.Group(); earthPivot.add(earthTilt);
  const earth=new THREE.Mesh(new THREE.SphereGeometry(RE,128,96),new THREE.MeshStandardMaterial({roughness:.9,metalness:0})); earthTilt.add(earth);
  const clouds=new THREE.Mesh(new THREE.SphereGeometry(RE+6000,96,64),new THREE.MeshStandardMaterial({transparent:true,depthWrite:false,opacity:0})); earthTilt.add(clouds);
  const atmo=atmosphere(RE+90000,[.35,.62,1],2.2,1.3); earthPivot.add(atmo);
  // local ground (pad area) sits on top of the planet
  const ground=new THREE.Group(); earthPivot.add(ground); ground.position.y=RE;
  function groundTex(){ const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d'); x.fillStyle='#5f6b45'; x.fillRect(0,0,512,512);
    for(let i=0;i<4000;i++){ const g=70+Math.random()*50|0; x.fillStyle=`rgba(${g+10},${g+25},${g-25},${Math.random()*.5})`; x.fillRect(Math.random()*512,Math.random()*512,4+Math.random()*14,4+Math.random()*14); }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(160,160); t.anisotropy=8; return t; }
  const groundMat=new THREE.MeshStandardMaterial({map:groundTex(),roughness:1,transparent:true});
  const plane=new THREE.Mesh(new THREE.CircleGeometry(30000,64),groundMat); plane.rotation.x=-Math.PI/2; plane.position.y=.2; ground.add(plane);
  const concrete=new THREE.MeshStandardMaterial({color:0x6f6c66,roughness:.95});
  const padDisk=new THREE.Mesh(new THREE.CylinderGeometry(70,75,2,48),concrete); padDisk.position.y=1; ground.add(padDisk);
  const trench=new THREE.Mesh(new THREE.BoxGeometry(14,2.2,90),new THREE.MeshStandardMaterial({color:0x2b2a28})); trench.position.set(0,1.2,-40); ground.add(trench);
  const ocean=new THREE.Mesh(new THREE.CircleGeometry(30000,64,0,Math.PI*.9),new THREE.MeshStandardMaterial({color:0x1f4f7a,roughness:.3,metalness:.2})); ocean.rotation.x=-Math.PI/2; ocean.position.set(0,.35,0); ocean.rotation.z=-.2; ground.add(ocean);
  // tower + lightning masts, rebuilt per rocket height
  const towerG=new THREE.Group(); ground.add(towerG);
  function buildTower(h,coreR){ towerG.clear(); const steel=new THREE.MeshStandardMaterial({color:0x6d717a,metalness:.6,roughness:.5}); const red=new THREE.MeshStandardMaterial({color:0x8a3a2a,metalness:.4,roughness:.6});
    const H=h*1.12, w=Math.max(6,coreR*1.6), x0=coreR+w/2+6;
    for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){ const c=new THREE.Mesh(new THREE.BoxGeometry(.8,H,.8),steel); c.position.set(x0+dx*w/2,H/2+2,dz*w/2); towerG.add(c); }
    for(let y=4;y<H;y+=6){ const b=new THREE.Mesh(new THREE.BoxGeometry(w,.5,w),steel); b.position.set(x0,y,0); towerG.add(b); }
    for(let y=8;y<H;y+=12){ for(const dz of [-1,1]){ const d=new THREE.Mesh(new THREE.BoxGeometry(.35,Math.hypot(w,12),.35),steel); d.position.set(x0,y+3,dz*w/2); d.rotation.x=Math.atan2(w,12)*(dz); towerG.add(d);} }
    const arm=new THREE.Mesh(new THREE.BoxGeometry(x0-coreR-.5,1.6,2.4),red); arm.position.set((x0+coreR)/2-.5,h*.86,0); towerG.add(arm); towerG.userData.arm=arm;
    for(const [mx,mz] of [[-90,-90],[90,-90],[-90,90],[90,90]]){ const m=new THREE.Mesh(new THREE.CylinderGeometry(.6,1.2,H*1.25,8),steel); m.position.set(mx,H*.625,mz); towerG.add(m); } }
  // smoke particles live in the ground frame so they stay with the pad
  const SMOKE=new THREE.Group(); ground.add(SMOKE);
  const smokeTex=glowTexture('rgba(235,235,235,.9)','rgba(200,200,200,.5)','rgba(180,180,180,0)');
  const smokePool=[]; for(let i=0;i<260;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0,color:0xdedede})); s.visible=false; SMOKE.add(s); smokePool.push({s,life:0,v:new THREE.Vector3(),g:1}); }
  let smokeIdx=0;
  function puff(pos,vel,size,life=6){ const p=smokePool[smokeIdx++%smokePool.length]; p.s.position.copy(pos); p.v.copy(vel); p.life=life; p.max=life; p.size=size; p.s.visible=true; }
  // plume
  function plumeTex(){ const c=document.createElement('canvas'); c.width=64; c.height=256; const x=c.getContext('2d'); const g=x.createLinearGradient(0,0,0,256);
    g.addColorStop(0,'rgba(255,255,240,1)'); g.addColorStop(.12,'rgba(255,230,150,.95)'); g.addColorStop(.4,'rgba(255,140,50,.65)'); g.addColorStop(1,'rgba(255,90,30,0)'); x.fillStyle=g; x.fillRect(0,0,64,256);
    const h=x.createLinearGradient(0,0,64,0); h.addColorStop(0,'rgba(0,0,0,1)'); h.addColorStop(.5,'rgba(0,0,0,0)'); h.addColorStop(1,'rgba(0,0,0,1)'); x.globalCompositeOperation='destination-out'; x.fillStyle=h; x.fillRect(0,0,64,256); return new THREE.CanvasTexture(c); }
  const PLUME_TEX=plumeTex();
  function makePlume(r,len){ const g=new THREE.Group(); const m=new THREE.MeshBasicMaterial({map:PLUME_TEX,transparent:true,opacity:.75,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
    for(let k=0;k<3;k++){ const geo=new THREE.CylinderGeometry(r,r*1.6,len,24,1,true); geo.translate(0,-len/2,0); const mesh=new THREE.Mesh(geo,m); mesh.rotation.y=k; mesh.scale.setScalar(1-k*.18); g.add(mesh); }
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({map:GLOW,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffc070})); glow.scale.set(r*4,r*4,1); g.add(glow);
    g.userData={r,len}; return g; }
  // shock cone at max-Q
  const vapor=new THREE.Mesh(new THREE.ConeGeometry(1,1,40,1,true),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide}));
  // rocket rig
  const pivot=new THREE.Group(); scene.add(pivot);
  let rocket=null, info=null, L=null, detached=[], plumes={}, satellite=null;
  // ---- booster recovery: plan (from Launch Library data when available), rig and landing site ----
  let LP=null, booster=null, bLegs=[], bPlume=null, bT0=157, bApo=125, bTe=0, bFail=0, bLanded=false;
  const boosterRig=new THREE.Group(); boosterRig.visible=false; scene.add(boosterRig);
  const landSite=new THREE.Group(); earthPivot.add(landSite);
  const landPool=[]; for(let i=0;i<70;i++){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0,color:0xeeeeee})); sp.visible=false; landSite.add(sp); landPool.push({s:sp,life:0,v:new THREE.Vector3()}); }
  let landIdx=0; function landPuff(pos,vel,size,life=5){ const q=landPool[landIdx++%landPool.length]; q.s.position.copy(pos); q.v.copy(vel); q.life=q.max=life; q.size=size; q.s.visible=true; }
  // What happens to the first stage, from Launch Library 2's landing record. Falls back to the usual plan for reusable rockets.
  function landingPlan(l,key){ const bs=(l.booster||[]); const b=bs.find(x=>x.landing&&x.landing.attempt)||bs.find(x=>x.landing)||bs[0]||null; const Ld=b&&b.landing;
    const reusable={falcon9:'ship',falconheavy:'ship',newglenn:'ship',starship:'tower'}[key];
    if(Ld&&Ld.attempt===false) return {expended:true,b};
    let kind=null;
    if(Ld&&Ld.attempt){ const ty=(Ld.type||'').toUpperCase(); kind= /ASDS/.test(ty)?'ship': /RTLS/.test(ty)? (key==='starship'?'tower':'pad') : /CATCH|TOWER/.test(ty)?'tower': /OCEAN|SPLASH/.test(ty)?'ocean' : (Ld.km>50?'ship':'pad'); }
    else if(reusable && !(Ld&&Ld.attempt===false)) kind=reusable;
    if(!kind) return null;
    const km = Ld&&Ld.km!=null? Ld.km : kind==='ship'? (key==='newglenn'?620:600) : kind==='ocean'? 600 : 0;
    return { kind, km, place:Ld&&Ld.place||'', abbrev:Ld&&Ld.abbrev||'', success:Ld? Ld.success : null, b, fromData:!!(Ld&&Ld.attempt),
      tl: key==='starship'? 420 : kind==='ship'? 505 : kind==='ocean'? 520 : 470 }; }
  function buildLandSite(){ landSite.clear(); landPool.forEach(q=>{ q.life=0; q.s.visible=false; landSite.add(q.s); }); if(!LP||LP.expended) return;
    const phi=LP.km*1000/RE; landSite.position.set(RE*Math.sin(phi),RE*Math.cos(phi), LP.km<5? 900:0); landSite.rotation.set(0,0,-phi);
    const mk=(geo,col,o={})=>new THREE.Mesh(geo,new THREE.MeshStandardMaterial(Object.assign({color:col,roughness:.85},o)));
    if(LP.kind==='ship'||LP.kind==='ocean'){ const sea=mk(new THREE.CircleGeometry(40000,64),0x1d4a72,{roughness:.35,metalness:.15}); sea.rotation.x=-Math.PI/2; sea.position.y=.3; landSite.add(sea); }
    if(LP.kind==='ship'){ const hull=mk(new THREE.BoxGeometry(91,6,52),0x3b3e44,{metalness:.4}); hull.position.y=3.3; landSite.add(hull);
      const ring=new THREE.Mesh(new THREE.RingGeometry(12,14,48),new THREE.MeshBasicMaterial({color:0xe9e4d6})); ring.rotation.x=-Math.PI/2; ring.position.y=6.35; landSite.add(ring);
      for(const r of [Math.PI/4,-Math.PI/4]){ const bar=new THREE.Mesh(new THREE.PlaneGeometry(2,26),new THREE.MeshBasicMaterial({color:0xe9e4d6})); bar.rotation.set(-Math.PI/2,0,r); bar.position.y=6.36; landSite.add(bar); }
      for(const sx of [-1,1]){ const wall=mk(new THREE.BoxGeometry(91,4,1),0x2a2c30); wall.position.set(0,8,sx*26); landSite.add(wall); } }
    if(LP.kind==='pad'||LP.kind==='tower'){ const land=mk(new THREE.CircleGeometry(3000,48),0x5f6b45,{roughness:1}); land.rotation.x=-Math.PI/2; land.position.y=.2; landSite.add(land);
      const pad=mk(new THREE.CylinderGeometry(55,58,1.2,48),0x77736c); pad.position.y=.8; landSite.add(pad);
      const ring=new THREE.Mesh(new THREE.RingGeometry(14,16,48),new THREE.MeshBasicMaterial({color:0xf0ebe0})); ring.rotation.x=-Math.PI/2; ring.position.y=1.45; landSite.add(ring); }
    if(LP.kind==='tower'){ const steel={metalness:.6,roughness:.5}; const tw=mk(new THREE.BoxGeometry(14,146,14),0x6d717a,steel); tw.position.set(-30,73,0); landSite.add(tw);
      for(const sz of [-1,1]){ const arm=mk(new THREE.BoxGeometry(34,3,3),0x8a8e96,steel); arm.position.set(-12,118,sz*7); landSite.add(arm); } } }
  // Booster position over time, in the landing site's frame: smooth curves through separation, apogee and touchdown.
  const herm=(p0,m0,p1,m1,u)=>{ const u2=u*u,u3=u2*u; return (2*u3-3*u2+1)*p0+(u3-2*u2+u)*m0+(-2*u3+3*u2)*p1+(u3-u2)*m1; };
  function bState(tt){ const t0=bT0, tl=LP.tl, ta=t0+(tl-t0)*.28; const a=prof(t0), a1=prof(t0+1);
    const cl=Math.min(Math.max(tt,t0),tl), u=(cl-t0)/(tl-t0);
    const dr=herm(a.dr,(a1.dr-a.dr)*(tl-t0),LP.km,0,u);
    const alt= cl<ta? herm(a.alt,(a1.alt-a.alt)*(ta-t0),bApo,0,(cl-t0)/(ta-t0)) : herm(bApo,0,0,0,(cl-ta)/(tl-ta));
    const g0=Math.PI/2-gamma(t0), back=LP.kind==='ship'||LP.kind==='ocean'? -.35 : -1.0;
    let tilt= tt<t0+3? g0 : tt<t0+15? lerp(g0,back,smooth(t0+3,t0+15,tt)) : tt<bTe? lerp(back,0,smooth(ta+30,bTe,tt)) : 0;
    return {alt:Math.max(0,alt), dr, tilt}; }
  // mission state
  let t=-12, warp=10, camMode='chase', running=false, events=[], lastAlt=0;
  const T=540; // nominal seconds to orbit
  const prof=t=>{ const p=clamp(t/T,0,1); return { alt:200*Math.pow(Math.sin(p*Math.PI/2),1.6), v:27400*Math.pow(p,1.1)+(t>0?Math.min(t,10)*15:0), dr:1600*Math.pow(p,2.8) }; };
  function gamma(t){ if(t<=8) return Math.PI/2; const a=prof(t), b=prof(t+1); return Math.atan2(b.alt-a.alt, Math.max(1e-6,b.dr-a.dr)); }
  function eventsFor(key,spec){ const E=[]; const isF=key==='falcon9'||key==='falconheavy', ss=key==='starship';
    E.push({t:-10,k:'count',n:'Terminal count',d:'The launch computer has taken over. Propellant tanks are topped off and the vehicle switches to internal power.'});
    E.push({t:-3,k:'ign',n:'Engine ignition',d:`${spec.engines.split(' + ')[0]} roar to life while hold-down clamps keep the rocket on the pad and computers check every engine.`});
    E.push({t:0,k:'lift',n:'Liftoff!',d:`The ${spec.name} clears the tower. Thrust is now greater than weight, so it accelerates upward, slowly at first because it’s at its heaviest.`});
    E.push({t:12,k:'pitch',n:'Pitch-over / gravity turn',d:'The rocket starts tilting downrange. From here gravity gently bends its path over, trading vertical climb for horizontal speed — the speed that actually makes an orbit.'});
    E.push({t:68,k:'maxq',n:'Max-Q',d:'Maximum aerodynamic pressure: the air is still thick and the rocket is now supersonic. Engines are often throttled down here to protect the structure. Notice the vapor cone.'});
    if(spec.boosters && !spec.boosters.heavy) E.push({t:118,k:'bsep',n:key==='soyuz'?'Booster separation (Korolev Cross)':'Booster separation',d:key==='soyuz'?'The four strap-on boosters peel away together, forming the famous cross shape.':'The solid/strap-on boosters burn out and fall away. Less dead weight means more acceleration.'});
    if(spec.boosters && spec.boosters.heavy) E.push({t:150,k:'bsep',n:'Side booster separation',d:'The two side cores separate and turn around to fly back to land side by side.'});
    E.push({t:ss?160:157,k:'meco',n:ss?'Hot staging':'MECO + stage separation',d:ss?'The Ship lights its engines while still attached to the booster, pushing itself away. The vented ring absorbs the blast.':'Main engine cut-off. The empty first stage is detached by pneumatic pushers. It is roughly 60–80 km up and moving at 7,000–8,000 km/h.'});
    E.push({t:ss?162:166,k:'ses',n:ss?'Ship engines at full thrust':'Second engine start',d:'The upper stage’s vacuum-optimized engine takes over. Its huge nozzle bell is designed for the near-vacuum up here.'});
    const t0=ss?160:157, B=LP&&LP.b, who=B&&B.serial? 'Booster '+B.serial : 'The booster';
    if(LP&&LP.expended) E.push({t:t0+20,k:'exp',n:'Booster expended',d:`${who} is not being recovered on this flight: it falls into the ocean once its job is done. Expending a booster frees up fuel to lift a heavier payload.`});
    if(LP&&!LP.expended){ const tl=LP.tl, where=LP.place||({ship:'a drone ship',pad:'the landing zone',tower:'the launch tower',ocean:'the ocean'})[LP.kind];
      E.push({t:t0+6,k:'flip',n:'Booster flips around',d:`${who} uses cold-gas thrusters to flip so its engines face the direction it is travelling. Watch it with the Booster camera.`});
      if(LP.kind==='pad'||LP.kind==='tower') E.push({t:t0+15,k:'bb',n:'Boostback burn',d:`${who} relights three engines to cancel its downrange speed and head back toward ${esc(where)}.`});
      else E.push({t:t0+15,k:'bb',n:'Booster heads for the landing',d:`${who} trims its path toward ${esc(where)}, ${Math.round(LP.km)} km downrange. Grid fins unfold to steer it once it is back in the air.`});
      E.push({t:Math.round(bTe),k:'entry',n:'Entry burn',d:'Falling at several times the speed of sound, the booster lights engines again to slow down and shield itself from the heat of re-entering the thick atmosphere.'});
      E.push({t:tl-30,k:'lburn',n:'Landing burn',d: LP.kind==='tower'? 'Super Heavy relights its center engines and slows to a hover beside the tower.' : 'The final burn: in about 30 seconds the booster sheds the last of its speed, timed to reach zero exactly as it touches down. There is no hovering: a Falcon 9 can’t throttle low enough to hover.'});
      if(bLegs.length) E.push({t:tl-8,k:'legs',n:'Landing legs deploy',d:'The four carbon-fiber legs swing down and lock a few seconds before touchdown.'});
      const real = L.kind==='past'&&LP.fromData? (LP.success===true? ` On the real flight this worked: ${who} landed${LP.place?' on '+esc(LP.place):''}${B&&B.flight?' after its '+ordinal(B.flight)+' flight':''}.` : LP.success===false? ' On the real flight the landing failed.' : ' The real outcome is not recorded yet.') : L.kind!=='past'&&LP.fromData? ` Planned: ${esc(where)}.` : '';
      E.push({t:tl,k:'land',n: LP.kind==='tower'?'Caught by the tower': LP.kind==='ocean'?'Splashdown':'Booster touchdown', d:(LP.kind==='tower'?'The tower’s arms close around the booster and hold it in the air.':LP.kind==='ocean'?'The booster settles into the sea.':'The first stage lands upright, ready to be inspected, refurbished and flown again.')+real}); }
    if(L.fair) E.push({t:205,k:'fair',n:'Fairing separation',d:'The nose cone halves split off. The atmosphere is now thin enough that the payload doesn’t need protection from air friction and heating.'});
    E.push({t:520,k:'seco',n:'SECO: orbit reached',d:'Second engine cut-off. At ~27,500 km/h the payload is falling around Earth as fast as the ground curves away beneath it. That’s orbit!'});
    E.push({t:545,k:'deploy',n:'Payload deployment',d:`The payload separates from the upper stage. ${L.mission&&L.mission!=='Unknown Payload'?L.mission+' is now in space.':'Mission accomplished.'}`});
    return E.sort((a,b)=>a.t-b.t); }
  function ordinal(n){ const s=['th','st','nd','rd'], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); }
  function headingFor(l){ return /PO|SSO/.test(l.orbit)?Math.PI: Math.abs(l.lat)>40?Math.PI/3: Math.PI/2; }

  function setup(l){
    L=l; const key=rocketKey(l.rocket); const spec=ROCKETS[key];
    if(rocket) pivot.remove(rocket); detached.forEach(d=>scene.remove(d.g)); detached=[]; if(satellite){ scene.remove(satellite); satellite=null; }
    rocket=buildRocket(key); pivot.add(rocket); info=rocket.userData; L.fair = info.fairingHalves.length>0;
    // plumes
    plumes={}; const e=spec.eng||{}; const bell=(e.bell||.5);
    const clusterR = Math.max(info.coreR*.85, bell);
    plumes.s1=makePlume(clusterR, info.height*.5); plumes.s1.position.y=-bell*2.2; info.stages[1].add(plumes.s1);
    plumes.b=info.boosters.map(b=>{ const p=makePlume(b.userData.r*.8,b.userData.h*.45); p.position.y=-b.userData.r*1.1; b.add(p); return p; });
    plumes.s2=makePlume(info.coreR*.55, info.height*.6); plumes.s2.position.y=info.s1Top-info.coreR*1.3; plumes.s2.visible=false; info.stages[2].add(plumes.s2);
    vapor.scale.set(info.coreR*3.2,info.height*.35,info.coreR*3.2); vapor.position.y=info.height*.72; vapor.rotation.x=0; rocket.add(vapor);
    buildTower(info.height,info.coreR);
    // planet orientation: pad on top, downrange = +x
    const P=ll2v(l.lat,l.lon,1).normalize(); const q1=new THREE.Quaternion().setFromUnitVectors(P,new THREE.Vector3(0,1,0));
    const north=new THREE.Vector3(0,1,0).sub(P.clone().multiplyScalar(P.y)).normalize(); const east=new THREE.Vector3().crossVectors(north,P).normalize();
    const az=headingFor(l); const H=north.clone().multiplyScalar(Math.cos(az)).add(east.clone().multiplyScalar(Math.sin(az))).normalize().applyQuaternion(q1);
    const q2=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(H.x,0,H.z).normalize(),new THREE.Vector3(1,0,0));
    earthTilt.quaternion.copy(q2.multiply(q1));
    earth.material.map=earthTexture(); earth.material.needsUpdate=true; clouds.material.map=cloudTexture(); clouds.material.alphaMap=null; clouds.material.needsUpdate=true;
    // ocean on the side that is water at the coast sites (cosmetic)
    ocean.visible = /Cape|Kennedy|Vandenberg|Mahia|Wenchang|Guiana|Starbase|Satish|Tanegashima|Haiyang/.test(l.site||'');
    LP=landingPlan(l,key); bT0=key==='starship'?160:157; bApo=key==='starship'?95:LP&&LP.kind==='ship'?125:110;
    if(LP&&!LP.expended){ bTe=bT0+30; for(let tt=bT0+40; tt<LP.tl; tt+=1){ const st=bState(tt); if(st.alt<62&&tt>bT0+60){ bTe=tt; break; } } }   // entry burn when it falls back to ~62 km
    buildLandSite(); bLegs=[];
    events=eventsFor(key,spec); events.forEach(e=>e.done=false); Cockpit.setup(info,spec);
    renderMode(l,spec);
    // UI
    { const lb=$('lCtl').querySelector('[data-c=booster]'); if(lb){ lb.hidden=!(LP&&!LP.expended); lb.disabled=true; } }
    $('lWho').textContent=shortProv(l.provider)||spec.maker; $('lName').textContent=l.mission; $('lPad').innerHTML=`${l.rocket}${exactRocket(l.rocket)?`, ${spec.height} m tall, ${spec.stages} stages`:`<br><span class="note">Shown with ${key==='generic'?'a typical small rocket':'a similar rocket, the '+spec.name}</span>`}<br>${flag(l.cc)}${l.pad}, ${shortSite(l.site)}<br>Going to: ${l.orbitName||'Not announced'}`;
    $('lLog').innerHTML=events.map((e,i)=>`<div class="ev" id="ev${i}"><span class="tm">${fmtT(e.t)}</span><span>${e.n}</span></div>`).join('');
    restart();
  }
  // Tells the visitor what they are watching: a simulation, previewing a future launch or replaying a past one, plus real facts.
  function renderMode(l,spec){ const past=l.kind==='past', when=new Date(l.net);
    const d=when-Date.now(), cd= d>0? (d>864e5? Math.floor(d/864e5)+' d '+Math.floor(d%864e5/36e5)+' h' : Math.floor(d/36e5)+' h '+Math.floor(d%36e5/6e4)+' min') : 'any moment';
    const st={Success:'Success',Failure:'Failure','Partial Failure':'Partial failure'}[l.status]||'';
    $('lMode').innerHTML = past? `<span class="lamp ${l.status==='Success'?'go':l.status?'red':''}">Simulated replay</span> flew ${when.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}${st?' · real result: <b>'+st+'</b>':''}`
                               : `<span class="lamp amber">Simulated preview</span> launches in ${cd}`;
    let bl=''; const B=LP&&LP.b;
    if(LP&&LP.expended) bl=`${B&&B.serial?esc(B.serial)+': ':''}booster expended, no landing attempt.`;
    else if(LP){ const where=LP.place? esc(LP.place)+(LP.abbrev&&LP.abbrev!==LP.place?' ('+esc(LP.abbrev)+')':'') : ({ship:'a drone ship',pad:'a landing zone',tower:'a tower catch',ocean:'a splashdown at sea'})[LP.kind];
      bl=`${B&&B.serial?'Booster '+esc(B.serial)+(B.flight?', '+ordinal(B.flight)+' flight':'')+'. ':''}${past?'Landing':'Planned landing'}: ${where}${LP.km>5?', ~'+Math.round(LP.km)+' km downrange':''}.`;
      if(past&&LP.fromData) bl+= LP.success===true? ' <b>Landed.</b>' : LP.success===false? ' <b>Landing failed.</b>' : '';
      if(!LP.fromData) bl+=' <span class="note">(typical plan; no landing data for this flight)</span>'; }
    $('lPhoto').innerHTML=photo(l.image||rocketPhoto(rocketKey(l.rocket)),l.rocket+', '+l.mission);
    $('lBoosterInfo').innerHTML=bl; $('lBoosterInfo').hidden=!bl;
    const v=l.video; const a=$('lVideo');
    if(v&&/^https:\/\//i.test(v.url)){ a.href=v.url; a.textContent=(past?'Watch the real launch':'Official webcast')+(v.official?'':' (unofficial stream)')+' ↗'; a.hidden=false; } else { a.hidden=true; a.removeAttribute('href'); }
    $('lVideoNone').hidden=!!(v&&v.url)||past; }
  function fmtT(s){ const sg=s<0?'T−':'T+'; s=Math.abs(Math.round(s)); return sg+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0'); }
  function restart(){ t=-12; running=true; lastAlt=0; userMoved=false;
    // reattach everything
    detached.forEach(d=>{ scene.remove(d.g); }); detached=[];
    rocket.add(info.stages[1]); rocket.add(info.stages[2]); rocket.add(info.stages[3]); info.boosters.forEach(b=>{ rocket.add(b); b.position.set(Math.cos(b.userData.ang)*(info.coreR+b.userData.r+(info.spec.boosters.gap||0)),0,Math.sin(b.userData.ang)*(info.coreR+b.userData.r+(info.spec.boosters.gap||0))); b.rotation.set(0,0,0); });
    info.stages[1].position.set(0,0,0); info.stages[1].rotation.set(0,0,0); info.stages[2].position.set(0,0,0); info.stages[3].position.set(0,0,0);
    info.fairingHalves.forEach(h=>{ h.userData.base.add(h); h.position.set(0,0,0); h.rotation.set(0,0,0); h.visible=true; });
    if(satellite){ scene.remove(satellite); satellite=null; }
    if(booster){ boosterRig.remove(booster); booster=null; } bLegs=[]; bPlume=null; bFail=0; bLanded=false; boosterRig.visible=false;
    { const lb=$('lCtl').querySelector('[data-c=booster]'); if(lb) lb.disabled=true; } if(camMode==='booster') camMode='chase';
    landPool.forEach(q=>{ q.life=0; q.s.visible=false; }); $('lBoostSec').hidden=true;
    plumes.s1.visible=false; plumes.b.forEach(p=>p.visible=false); plumes.s2.visible=false;
    events.forEach((e,i)=>{ e.done=false; const el=$('ev'+i); el&&el.classList.remove('done'); });
    smokePool.forEach(p=>{p.life=0;p.s.visible=false;});
    if(towerG.userData.arm) towerG.userData.arm.rotation.y=0;
    setCam(camMode,true); drawProfile(); }
  function detach(obj, vel, spin, life=40){ obj.updateMatrixWorld(); const g=new THREE.Group(); scene.add(g);
    const wp=new THREE.Vector3(), wq=new THREE.Quaternion(), ws=new THREE.Vector3(); obj.matrixWorld.decompose(wp,wq,ws);
    g.position.copy(wp); g.quaternion.copy(wq); obj.parent.remove(obj); obj.position.set(0,0,0); obj.rotation.set(0,0,0); g.add(obj);
    detached.push({g,vel,spin,life}); return g; }
  function thrustDir(){ return new THREE.Vector3(0,1,0).applyQuaternion(pivot.quaternion); }
  function fire(e){ const up=thrustDir(); const side=new THREE.Vector3(0,0,1);
    switch(e.k){
      case 'ign': plumes.s1.visible=true; plumes.b.forEach(p=>p.visible=true); break;
      case 'lift': if(towerG.userData.arm) towerG.userData.arm.rotation.y=.9; break;
      case 'bsep': info.boosters.forEach(b=>{ const out=b.userData.out.clone().applyQuaternion(pivot.quaternion); b.children.forEach(c=>{ if(c.userData.len) c.visible=false; }); detach(b,out.multiplyScalar(6).add(up.clone().multiplyScalar(-4)),new THREE.Vector3(out.z*.4,0,-out.x*.4)); }); break;
      case 'meco': plumes.s1.visible=false;
        if(LP&&!LP.expended){ booster=info.stages[1].clone(true); booster.position.set(0,0,0); booster.rotation.set(0,0,0); boosterRig.add(booster);
          booster.traverse(o=>{ if(o.userData&&o.userData.len) { bPlume=bPlume||o; o.visible=false; } });
          booster.traverse(o=>{ if(o.isMesh&&o.material===MAT.leg&&o.geometry.parameters&&o.geometry.parameters.height>=3){ o.rotation.order='YXZ'; bLegs.push({m:o,p:o.position.clone(),h:o.geometry.parameters.height}); } });
          const lb=$('lCtl').querySelector('[data-c=booster]'); if(lb) lb.disabled=false; $('lBoostSec').hidden=false; }
        detach(info.stages[1],up.clone().multiplyScalar(-6),new THREE.Vector3(.05,0,.15)); break;
      case 'land': if(LP&&LP.success===false&&L.kind==='past'&&LP.fromData) bFail=.001; break;
      case 'ses': plumes.s2.visible=true; break;
      case 'fair': info.fairingHalves.slice().forEach(h=>{ const dir=new THREE.Vector3(h.userData.dir,0,0).applyQuaternion(pivot.quaternion); h.parent.updateMatrixWorld(); detach(h,dir.multiplyScalar(5).add(up.clone().multiplyScalar(-3)),new THREE.Vector3(0,0,-h.userData.dir*.5)); }); break;
      case 'seco': plumes.s2.visible=false; break;
      case 'deploy': { const sat=new THREE.Group(); const body=new THREE.Mesh(new THREE.BoxGeometry(info.coreR*.9,info.coreR*.5,info.coreR*.9),MAT.gold); sat.add(body);
        for(const s of [-1,1]){ const pn=new THREE.Mesh(new THREE.BoxGeometry(info.coreR*3,.05,info.coreR*.8),new THREE.MeshStandardMaterial({color:0x1b3d8f,metalness:.6,roughness:.3})); pn.position.x=s*info.coreR*2; sat.add(pn); }
        info.stages[3].add(sat); sat.position.y=info.height-info.coreR*1.2; satellite=detach(sat,up.clone().multiplyScalar(1.5),new THREE.Vector3(0,.2,0),1e9); break; }
    }
    if(['lift','maxq','meco','seco','bsep','fair','deploy','land','entry','lburn'].includes(e.k)) toast(e.n);
    if(e.k==='meco'&&booster&&camMode!=='booster') setTimeout(()=>toast('Booster separated: press “Booster” to follow it down'),1800);
    if(e.k==='land'&&camMode==='booster') big(LP.kind==='tower'?'CAUGHT':LP.kind==='ocean'?'SPLASHDOWN':bFail?'LANDING FAILED':'TOUCHDOWN');
    if(e.k==='lift') big('LIFTOFF'); if(e.k==='seco') big('ORBIT');
    if(['meco','bsep','fair'].includes(e.k)) flash(.22); if(e.k==='ign') flash(.12); if(e.k==='meco'||e.k==='seco') LaunchAudio.beep(660,.15); }
  let toastT=0, bigT=0;
  function toast(s){ const el=$('lToast'); el.textContent=s; el.style.opacity=1; toastT=3; }
  function big(s){ const el=$('lBig'); el.textContent=s; el.style.opacity=1; bigT=2.2; }
  function setCam(m,reset){ camMode=m; document.querySelectorAll('#lCtl [data-c]').forEach(b=>b.classList.toggle('on',b.dataset.c===m)); controls.enabled = m==='free' || m==='chase' || m==='side' || m==='booster';
    Cockpit.show(m==='cockpit'); camera.up.set(0,1,0); if(m==='cockpit') return;
    if(m==='booster'&&booster){ const h=info.s1Top||40; camera.position.set(h*1.6,h*.6,h*2.2); controls.target.set(0,h*.5,0); userMoved=false; return; }
    if(reset||m!=='free'){ const h=info?info.height:60; const off = m==='side'? new THREE.Vector3(0,h*.2,h*2.6) : new THREE.Vector3(h*1.1,h*.05,h*1.5); camera.position.copy(off); controls.target.set(0,h*.5,0); } }
  document.querySelectorAll('#lCtl [data-c]').forEach(b=>b.onclick=()=>setCam(b.dataset.c));
  document.querySelectorAll('#lCtl [data-w]').forEach(b=>b.onclick=()=>{ warp=+b.dataset.w; document.querySelectorAll('#lCtl [data-w]').forEach(x=>x.classList.toggle('on',x===b)); });
  $('lRestart').onclick=()=>restart();
  $('lSound').onclick=e=>{ const on=LaunchAudio.toggle(); e.currentTarget.textContent=on?'Sound on':'Sound off'; e.currentTarget.classList.toggle('on',on); e.currentTarget.setAttribute('aria-pressed',String(on)); };
  function flash(a=.35){ const f=$('lFlash'); f.style.transition='none'; f.style.opacity=a; requestAnimationFrame(()=>{ f.style.transition='opacity .7s'; f.style.opacity=0; }); }
  $('lToHangar').onclick=()=>show('hangar',rocketKey(L.rocket));

  // ascent profile mini-chart
  const pc=$('lProf'), px=pc.getContext('2d');
  function drawProfile(){ const W=pc.width,H=pc.height; px.clearRect(0,0,W,H); px.strokeStyle='rgba(159,240,176,.12)'; px.lineWidth=1;
    for(let i=0;i<=4;i++){ px.beginPath(); px.moveTo(40,10+i*(H-40)/4); px.lineTo(W-10,10+i*(H-40)/4); px.stroke(); }
    px.fillStyle='rgba(159,240,176,.6)'; px.font='18px "B612 Mono"'; px.fillText('200 km',2,24); px.fillText('0',20,H-28); px.fillText('downrange',W-120,H-6);
    const X=d=>40+d/1650*(W-50), Y=a=>H-30-a/210*(H-40);
    px.strokeStyle='rgba(159,240,176,.3)'; px.setLineDash([6,6]); px.lineWidth=3; px.beginPath(); for(let s=0;s<=T;s+=5){ const p=prof(s); s?px.lineTo(X(p.dr),Y(p.alt)):px.moveTo(X(p.dr),Y(p.alt)); } px.stroke(); px.setLineDash([]);
    if(t>0){ px.strokeStyle='#9ff0b0'; px.lineWidth=4; px.beginPath(); for(let s=0;s<=Math.min(t,T);s+=3){ const p=prof(s); s?px.lineTo(X(p.dr),Y(p.alt)):px.moveTo(X(p.dr),Y(p.alt)); } px.stroke();
      const p=prof(Math.min(t,T)); px.fillStyle='#fff'; px.beginPath(); px.arc(X(p.dr),Y(p.alt),6,0,6.283); px.fill(); }
    events.filter(e=>['maxq','meco','fair','seco'].includes(e.k)).forEach(e=>{ const p=prof(e.t); px.fillStyle=e.done?'#ffc35a':'rgba(159,240,176,.35)'; px.beginPath(); px.arc(X(p.dr),Y(p.alt),4,0,6.283); px.fill(); }); }

  const camWorld=new THREE.Vector3(); let profAcc=0, userMoved=false; controls.addEventListener('start',()=>userMoved=true);
  function update(dt){ if(!rocket) return;
    const w = t<20 ? Math.min(warp,1.5) : warp; // liftoff always near real-time
    if(running) t+=dt*w; if(t>620){ running=false; }
    const p=prof(Math.max(t,0)); const alt=p.alt*1000, dr=p.dr*1000, g=gamma(Math.max(t,0));
    // move the world, keep rocket near origin
    const lift = t<0?0:alt;
    const followB = camMode==='booster'&&booster; let bs=null;
    if(booster){ bs=bState(t); }
    if(followB){ const legDrop=bLegs.reduce((m,L)=>Math.max(m,-(L.p.y-.83*L.h)),0)*smooth(LP.tl-8,LP.tl-6,t); const deck = (LP.kind==='ship'?6.35: LP.kind==='ocean'?-2 : LP.kind==='tower'?40 : 1.4)+legDrop;
      earthPivot.position.set(0,-RE-(bs.alt*1000+deck),0); earthPivot.rotation.z = bs.dr*1000/RE;
      if(LP.km<5) earthPivot.position.z=-900; else earthPivot.position.z=0; }
    else { earthPivot.position.set(0,-RE-lift,0); earthPivot.rotation.z = dr/RE; earthPivot.position.z=0; }
    pivot.visible=!followB; detached.forEach(d=>d.g.visible=!followB); if(satellite) satellite.visible=!followB; boosterRig.visible=!!followB;
    pivot.rotation.z = -(Math.PI/2-g);
    if(booster&&bs){ // booster attitude, burns, legs, touchdown
      const tl=LP.tl, burn = (t>bT0+15&&t<bT0+(LP.kind==='ship'||LP.kind==='ocean'?32:55)) || (t>bTe&&t<bTe+20) || (t>tl-30&&t<tl);
      let tilt=bs.tilt; if(bFail){ bFail+=dt*Math.min(warp,2); tilt=Math.min(1.45,bFail*.8); }
      booster.rotation.set(0,0,-tilt);
      if(bPlume){ bPlume.visible=burn; if(burn){ const f=.85+Math.random()*.3; const k=t>tl-30?.55:1; bPlume.scale.set(k*f,k*f*1.1,k*f); } }
      const kl=smooth(tl-8,tl-6,t); bLegs.forEach(L=>{ L.m.rotation.x=-.62*kl; const a=Math.atan2(L.p.z,L.p.x); L.m.position.set(L.p.x+Math.cos(a)*L.h*.32*kl, L.p.y-L.h*.42*kl, L.p.z+Math.sin(a)*L.h*.32*kl); });
      if(followB&&t>tl-6&&t<tl+3&&running&&!bLanded){ for(let k=0;k<3;k++) landPuff(new THREE.Vector3((Math.random()-.5)*12,LP.kind==='ship'?7:2,(Math.random()-.5)*12),new THREE.Vector3((Math.random()-.5)*30,3+Math.random()*6,(Math.random()-.5)*30),12,4); }
      if(t>=tl) bLanded=true;
      const b2=bState(t+1), sp=Math.hypot(b2.alt-bs.alt,b2.dr-bs.dr)*3600;
      const bbEnd=bT0+(LP.kind==='ship'||LP.kind==='ocean'?32:55); const ph= t<bT0+15?'Flipping': t<bbEnd?(LP.kind==='ship'||LP.kind==='ocean'?'Trim burn':'Boostback burn'): t<bTe?'Coasting': t<bTe+20?'Entry burn': t<tl-30?'Falling, steering with grid fins': t<tl?'Landing burn': bFail?'Landing failed':'Landed';
      $('lBoost').textContent=`${bs.alt.toFixed(bs.alt<10?2:0)} km · ${Math.round(t>=tl?0:sp).toLocaleString()} km/h · ${ph}`; }
    landPool.forEach(q=>{ if(q.life<=0){ q.s.visible=false; return; } q.life-=dt; q.s.position.addScaledVector(q.v,dt); q.v.multiplyScalar(.97); const a=q.life/q.max; const sz=q.size*(1+(1-a)*3); q.s.scale.set(sz,sz,1); q.s.material.opacity=Math.min(.7,a*.8); });
    // events
    events.forEach((e,i)=>{ if(!e.done&&t>=e.t){ e.done=true; $('ev'+i)?.classList.add('done'); fire(e); const now=$('lNow'); now.innerHTML=`<b>${e.n}.</b> ${e.d}`; } });
    // plume flicker & altitude expansion
    const expand=1+Math.min(alt/40000,3);
    [plumes.s1,...plumes.b,plumes.s2].forEach(pl=>{ if(!pl||!pl.visible) return; const f=.9+Math.random()*.2; const ign = t<0? clamp((t+3)/3,0,1)*.6:1; pl.scale.set(expand*f*ign,(1+(expand-1)*.6)*f*ign,expand*f*ign); });
    // detached parts drift away (relative frame)
    const acc=thrustDir().multiplyScalar(t>520?0:-(t<160?14:9)*Math.min(w,10)*.12);
    detached.forEach(d=>{ d.vel.add(acc.clone().multiplyScalar(dt)); d.g.position.add(d.vel.clone().multiplyScalar(dt*Math.min(w,10)*.6)); d.g.rotation.x+=d.spin.x*dt; d.g.rotation.y+=d.spin.y*dt; d.g.rotation.z+=d.spin.z*dt; d.life-=dt; });
    detached=detached.filter(d=>{ if(d.life<=0||d.g.position.length()>8000){ scene.remove(d.g); return false; } return true; });
    // smoke at pad
    if(t>-3&&t<14 && running){ for(let k=0;k<4;k++){ const side=Math.random()<.5?-1:1; puff(new THREE.Vector3((Math.random()-.5)*20,6,-30-Math.random()*20),new THREE.Vector3(side*(8+Math.random()*25)*(Math.random()),4+Math.random()*10,-(20+Math.random()*40)),info.coreR*5,7+Math.random()*4); } }
    if(t>0&&t<25&&running){ const base=new THREE.Vector3(0,lift+2,0); for(let k=0;k<2;k++) puff(base.clone().add(new THREE.Vector3((Math.random()-.5)*info.coreR*3,0,(Math.random()-.5)*info.coreR*3)),new THREE.Vector3((Math.random()-.5)*10,Math.random()*4,(Math.random()-.5)*10),info.coreR*4,9); }
    smokePool.forEach(pp=>{ if(pp.life<=0){ pp.s.visible=false; return; } pp.life-=dt; pp.s.position.addScaledVector(pp.v,dt); pp.v.multiplyScalar(.985); const a=pp.life/pp.max; const s=pp.size*(1+(1-a)*3.5); pp.s.scale.set(s,s,1); pp.s.material.opacity=Math.min(.75,a*.9); });
    // vapor cone around max-Q
    vapor.material.opacity = t>52&&t<82 ? .22*Math.sin((t-52)/30*Math.PI)*(0.85+Math.random()*.3) : 0;
    // sky & environment by altitude
    const ka=(followB? bs.alt*1000 : alt)/1000; const s1=smooth(0,35,ka), s2=smooth(25,90,ka);
    const top=new THREE.Color(0x2f6fc4).lerp(new THREE.Color(0x061230),s1).lerp(new THREE.Color(0x000000),s2);
    const bot=new THREE.Color(0xbcd8f3).lerp(new THREE.Color(0x4c78b8),s1).lerp(new THREE.Color(0x02040a),s2);
    skyMat.uniforms.top.value.copy(top); skyMat.uniforms.bot.value.copy(bot); sky.position.copy(camera.position);
    stars.material.opacity=smooth(30,80,ka)*.9; stars.position.copy(camera.position);
    groundMat.opacity=1-smooth(8,30,ka); plane.visible=groundMat.opacity>0.01; towerG.visible=padDisk.visible=trench.visible=ka<40;
    clouds.material.opacity=smooth(5,40,ka)*.5; atmo.visible=ka>15;
    if(!scene.fog) scene.fog=new THREE.Fog(0xbcd8f3,1,1); scene.fog.color.copy(bot); const fk=smooth(15,30,ka); scene.fog.near=lerp(3000+ka*2000,1e9,fk); scene.fog.far=lerp(40000+ka*30000,2e9,fk);
    hemi.intensity=.75-.35*s2;
    // camera
    const H=followB? (info.s1Top||40) : info.height; const center= followB? new THREE.Vector3(0,H*.5,0).applyEuler(booster.rotation) : new THREE.Vector3(0,H*.5,0).applyQuaternion(pivot.quaternion);
    if(camMode==='cockpit'){ const f=thrustDir(); const gup=new THREE.Vector3(-f.y,f.x,0); const top=new THREE.Vector3(0,H*1.02,0).applyQuaternion(pivot.quaternion).add(f.clone().multiplyScalar(2));
      camera.position.copy(top); camera.up.copy(gup); camera.lookAt(top.clone().add(f.clone().applyAxisAngle(new THREE.Vector3(0,0,1),-0.42))); if(camera.fov!==72){ camera.fov=72; camera.updateProjectionMatrix(); } }
    else if(camMode==='pad'){ const padCam=new THREE.Vector3(-260,25,320); ground.localToWorld(camWorld.copy(padCam)); camera.position.copy(camWorld); camera.lookAt(center); camera.fov=lerp(camera.fov, clamp(50-Math.log10(1+alt/50)*14,3,50),.08); camera.updateProjectionMatrix(); }
    else { if(camera.fov!==50){ camera.fov=50; camera.updateProjectionMatrix(); } const delta=center.clone().sub(controls.target); controls.target.add(delta); camera.position.add(delta);
      if(camMode==='chase'&&!userMoved&&t>25&&!followB){ const k=smooth(25,240,t); const off=new THREE.Vector3(lerp(H*1.1,-H*.6,k),lerp(H*.05,H*1.3,k),lerp(H*1.5,H*2.4,k)); camera.position.lerp(center.clone().add(off),.02); }
      controls.update(); }
    // HUD
    $('lClock').textContent=fmtT(t);
    $('lAlt').textContent=(t<0?0:p.alt).toFixed(p.alt<10?1:0)+' km';
    $('lSpd').textContent=Math.round(t<0?0:p.v).toLocaleString()+' km/h';
    $('lDr').textContent=Math.round(t<0?0:p.dr).toLocaleString()+' km';
    const gl = t<0?1: t<157? 1.2+t/157*2.6 : t<166? 0 : t<520? .6+(t-166)/354*3.2 : 0;
    $('lG').textContent=gl.toFixed(1)+' g';
    const st = t<-3?'On the pad, fueled': t<0?'Ignition sequence': t<157?'First stage burning': t<166?'Coasting through staging': t<520?'Second stage burning':'In orbit';
    const ls=$('lStage'); ls.textContent=st; ls.className='lamp '+(t<-3?'':t<520?'amber':'go'); $('lBar').style.width=clamp(t/545*100,0,100)+'%';
    // vehicle systems, cockpit, sound, shake
    const s1Gone=events.some(e=>e.k==='meco'&&e.done);
    const thr=Cockpit.update({t,alt:t<0?0:p.alt,v:t<0?0:p.v,dr:t<0?0:p.dr,gammaDeg:g*180/Math.PI,gl,met:fmtT(t),s1on:plumes.s1.visible,bon:plumes.b.some(x=>x.visible),s2on:plumes.s2.visible,stage1Gone:s1Gone,events})||0;
    const thrNow = t<-3?0: t<0? (t+3)/3: plumes.s1.visible? (t>45&&t<78?.72:1) : plumes.s2.visible?1:0;
    LaunchAudio.update(t,thrNow,p.alt,!plumes.s1.visible&&plumes.s2.visible);
    const shake = running&&!followB? (t>-3&&t<18? .5*(1-Math.max(0,t)/18)+.15 : 0) + (t>50&&t<80? .45*Math.sin((t-50)/30*Math.PI):0) : 0;
    if(shake>0.01){ const amp = camMode==='cockpit'? .02*shake : H*.004*shake; camera.position.x+=(Math.random()-.5)*amp; camera.position.y+=(Math.random()-.5)*amp; if(camMode==='cockpit') camera.rotation.z+=(Math.random()-.5)*.006*shake;
      const d=document.querySelector('#cockpit .dash'); if(d) d.style.transform=`translate(${((Math.random()-.5)*4*shake).toFixed(1)}px,${((Math.random()-.5)*4*shake).toFixed(1)}px)`; }
    profAcc+=dt; if(profAcc>.25){ profAcc=0; drawProfile(); }
    toastT-=dt; if(toastT<=0) $('lToast').style.opacity=0; bigT-=dt; if(bigT<=0) $('lBig').style.opacity=0;
  }
  // booster/webcast details arrived after the view was set up: refresh the plan and panel if nothing has flown yet
  function refreshInfo(){ if(!L||!rocket) return; const key=rocketKey(L.rocket); if(t<bT0){ setup(L); } else renderMode(L,ROCKETS[key]); }
  return { scene,camera,labels, refreshInfo, _seek(s){ t=s; },
    show(l){ controls.enabled=camMode!=='cockpit'; LaunchAudio.unmute(); if(l){ setup(l); } else if(!rocket){ setup(VIEWS.earth.nextLaunch()||DATA.up[0]); } Cockpit.show(camMode==='cockpit'); },
    hide(){ controls.enabled=false; LaunchAudio.mute(); Cockpit.show(false); $('lToast').style.opacity=0; $('lBig').style.opacity=0; },
    update };
});
