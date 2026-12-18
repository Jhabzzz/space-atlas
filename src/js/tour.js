// ================= GUIDED TOUR =================
// A short walkthrough of the Launches screen, shown once on a visitor's first entry.
// Skip with the button or Escape; replay any time from the Tour button in the header.
const TOUR=(()=>{
  const KEY='orbitals-tour-done';
  const steps=[
    { sel:'#tabs', title:'Seven ways in',
      body:'Launches, Satellites, Launch view, Rockets, Moon, Solar system and How it works. You start on Launches.' },
    { sel:'#v-earth .left .sec:first-child', title:'Next launch anywhere on Earth',
      body:'A live countdown to the next orbital launch. “Show on the globe” flies you to its launch pad.' },
    { sel:'#v-earth .right', title:'Every launch, searchable',
      body:'Switch between upcoming, recent and milestone launches, or search a rocket, company, country or site. Click any launch for its details.' },
    { sel:'#gl', title:'The globe', center:true,
      body:'Drag to turn it, scroll or pinch to zoom. Glowing dots are launch pads: click one to see what flies from there.' },
    { sel:'#v-earth .left .switches', title:'Layers',
      body:'Turn satellite shells, space stations, place names and the latitude/longitude grid on or off. Satellites move 60× faster than real life so you can see them travel; the ISS is shown at its real position and speed.' },
    { sel:'#eCoord', wide:true, title:'Where you are looking',
      body:'Exact coordinates and the country or ocean under your cursor, or at the centre of the view.' },
    { sel:'#src', title:'Is it live?',
      body:'Green means launch data under an hour old. Amber means the newest data is older, and says how old.' },
    { sel:'#tourBtn', title:'That’s it',
      body:'Replay this tour any time from here. Try the Satellites tab next to follow the ISS.' },
  ];
  let i=0, open=false, lastFocus=null;
  const veil=document.createElement('div'); veil.id='tourVeil'; veil.setAttribute('aria-hidden','true');
  const hole=document.createElement('div'); hole.id='tourHole';
  const tip=document.createElement('div'); tip.id='tourTip'; tip.setAttribute('role','dialog'); tip.setAttribute('aria-modal','true'); tip.setAttribute('aria-labelledby','tourTitle');
  document.body.append(veil,hole,tip);
  const visible=el=>{ if(!el) return false; const r=el.getBoundingClientRect(); return r.width>4&&r.height>4&&getComputedStyle(el).visibility!=='hidden'; };
  const avail=()=>steps.filter(s=>!(s.wide&&innerWidth<768)&&(s.center||visible(document.querySelector(s.sel))));
  function place(){ if(!open) return; const list=avail(); const s=list[i]; if(!s){ end(); return; }
    const el=document.querySelector(s.sel); let r=el.getBoundingClientRect();
    if(s.center){ const w=Math.min(innerWidth*.42,520), h=Math.min(innerHeight*.5,420); r={left:innerWidth/2-w/2,top:innerHeight/2-h/2,width:w,height:h,right:innerWidth/2+w/2,bottom:innerHeight/2+h/2}; }
    const pad=6; Object.assign(hole.style,{left:(r.left-pad)+'px',top:(r.top-pad)+'px',width:(r.width+pad*2)+'px',height:(r.height+pad*2)+'px',borderRadius:s.center?'50%':'4px'});
    tip.innerHTML=`<div class="tt-step">${i+1} of ${list.length}</div><h2 id="tourTitle">${s.title}</h2><p>${s.body}</p>
      <div class="tt-acts"><button class="tt-skip" data-a="skip">${i===list.length-1?'Close':'Skip tour'}</button><span></span>
      ${i>0?'<button data-a="back">Back</button>':''}<button class="go" data-a="next">${i===list.length-1?'Done':'Next'}</button></div>`;
    // put the card beside the highlighted area, on whichever side has room
    const tw=Math.min(320,innerWidth-24); tip.style.width=tw+'px'; const th=tip.offsetHeight, g=14;
    let x, y;
    if(r.right+g+tw<innerWidth-8){ x=r.right+g; y=r.top; }
    else if(r.left-g-tw>8){ x=r.left-g-tw; y=r.top; }
    else { x=Math.min(Math.max(8,r.left),innerWidth-tw-8); y= r.bottom+g+th<innerHeight-8? r.bottom+g : Math.max(8,r.top-g-th); }
    if(s.center){ x=Math.min(r.right+g, innerWidth-tw-8); y=innerHeight/2-th/2; }
    tip.style.left=x+'px'; tip.style.top=Math.max(8,Math.min(innerHeight-th-8,y))+'px';
    tip.querySelector('[data-a=next]').focus({preventScroll:true}); }
  function start(){ if(introOpen) return; if(current!=='earth') show('earth');
    i=0; open=true; lastFocus=document.activeElement; document.body.classList.add('touring'); setTimeout(place,60); }
  function end(){ open=false; document.body.classList.remove('touring'); try{ localStorage.setItem(KEY,'1'); }catch(e){}
    if(lastFocus&&lastFocus.focus) lastFocus.focus({preventScroll:true}); }
  tip.addEventListener('click',e=>{ const a=e.target.closest('button')?.dataset.a; if(!a) return;
    const n=avail().length; if(a==='skip') end(); else if(a==='back'){ i=Math.max(0,i-1); place(); } else if(a==='next'){ if(i>=n-1) end(); else { i++; place(); } } });
  veil.addEventListener('click',end);
  addEventListener('keydown',e=>{ if(!open) return;
    if(e.key==='Escape'){ e.preventDefault(); end(); }
    else if(e.key==='ArrowRight'){ const n=avail().length; if(i<n-1){ i++; place(); } }
    else if(e.key==='ArrowLeft'&&i>0){ i--; place(); }
    else if(e.key==='Tab'){ // keep focus inside the card
      const b=[...tip.querySelectorAll('button')]; const k=b.indexOf(document.activeElement);
      e.preventDefault(); b[(k+(e.shiftKey?-1:1)+b.length)%b.length].focus(); } });
  addEventListener('resize',()=>{ if(open) place(); });
  const seen=()=>{ try{ return localStorage.getItem(KEY)==='1'; }catch(e){ return true; } };
  // First-time welcome pop-up: offers the tour, or lets people skip it. Shown once, right after entering.
  const pop=document.createElement('div'); pop.id='tourPop'; pop.setAttribute('role','dialog'); pop.setAttribute('aria-modal','true'); pop.setAttribute('aria-labelledby','tourPopTitle');
  pop.innerHTML=`<div class="tp-card">
      <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true">${(document.querySelector('#top .brand svg')||{innerHTML:''}).innerHTML}</svg>
      <h2 id="tourPopTitle">New to Orbitals?</h2>
      <p>Take a 30-second tour of what everything does, or skip it and explore on your own. You can replay it any time from the Tour button.</p>
      <div class="tp-acts"><button class="go" data-p="go">Take the tour</button><button data-p="skip">Skip</button></div>
    </div>`;
  document.body.appendChild(pop);
  let popOpen=false;
  function closePop(take){ popOpen=false; pop.classList.remove('on'); document.body.classList.remove('popping');
    if(take) start(); else { try{ localStorage.setItem(KEY,'1'); }catch(e){} } }
  pop.addEventListener('click',e=>{ const a=e.target.closest('button')?.dataset.p; if(a) closePop(a==='go'); else if(e.target===pop) closePop(false); });
  pop.addEventListener('keydown',e=>{ if(e.key==='Escape'){ e.preventDefault(); closePop(false); }
    else if(e.key==='Tab'){ const b=[...pop.querySelectorAll('button')]; const k=b.indexOf(document.activeElement); e.preventDefault(); b[(k+(e.shiftKey?-1:1)+b.length)%b.length].focus(); } });
  function welcome(){ if(seen()||popOpen||open||introOpen) return; popOpen=true; document.body.classList.add('popping'); pop.classList.add('on');
    setTimeout(()=>pop.querySelector('[data-p=go]').focus({preventScroll:true}),50); }
  return { start, end, firstVisit(){ setTimeout(welcome,700); }, get open(){ return open||popOpen; } };
})();
$('tourBtn').onclick=()=>TOUR.start();
