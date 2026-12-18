// ================= KEYBOARD + SCREEN READER ACCESS FOR LIST ROWS =================
// Rows in the side lists (launches, satellites, rockets, Moon sites, planets) are drawn as
// clickable <div>s. This makes every row a focusable button: Tab reaches it, Enter or Space
// picks it, and the selected row is announced as the current one. Lists re-render with
// innerHTML, so a MutationObserver re-applies this, and focus returns to the picked row.
(()=>{
  const LISTS=['eList','satList','hRows','mList','sList'].map(id=>$(id)).filter(Boolean);
  function sync(list){
    list.querySelectorAll('.row').forEach(r=>{
      if(!r.hasAttribute('tabindex')){ r.tabIndex=0; if(!r.querySelector('button')) r.setAttribute('role','button'); }   // a row holding its own button stays a plain focusable row
      const on=r.classList.contains('sel');
      if(on) r.setAttribute('aria-current','true'); else r.removeAttribute('aria-current');
    });
  }
  const keyOf=r=>JSON.stringify(Object.assign({},r.dataset));
  LISTS.forEach(list=>{
    sync(list);
    new MutationObserver(()=>sync(list)).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    list.addEventListener('keydown',e=>{
      const r=e.target.closest&&e.target.closest('.row');
      if(!r||r!==e.target) return;
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault(); const k=keyOf(r); r.click();
        // the list may have been rebuilt by the click: put focus back on the same row
        requestAnimationFrame(()=>{ if(list.contains(document.activeElement)) return;
          const again=[...list.querySelectorAll('.row')].find(x=>keyOf(x)===k); if(again) again.focus({preventScroll:true}); });
      } else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        const rows=[...list.querySelectorAll('.row')], i=rows.indexOf(r), n=rows[i+(e.key==='ArrowDown'?1:-1)];
        if(n){ e.preventDefault(); n.focus(); }
      }
    });
  });
})();
