  let busy=false,lastVisible=0,fadeLayer,fadeAnim;
  function finishFade(){
    fadeAnim?.cancel();fadeLayer?.remove();fadeLayer=fadeAnim=null;
  }
  function outgoing(){
    finishFade();
    if(motion.matches||document.hidden||!view.animate||flowing()||zoom>1.5)return null;
    const box=view.getBoundingClientRect();
    const pieces=[...stage.querySelectorAll('#pageSurface,.neighbor canvas[data-rendered]')].map(el=>{
      const r=el.getBoundingClientRect();
      return {el,left:r.left-box.left,top:r.top-box.top,width:r.width,height:r.height};
    });
    return ()=>{
      const layer=document.createElement('div');
      layer.setAttribute('aria-hidden','true');layer.className='outgoing';
      Object.assign(layer.style,{left:view.offsetLeft+'px',top:view.offsetTop+'px',width:box.width+'px',height:box.height+'px'});
      for(const {el,left,top,width,height} of pieces){
        if(el.isConnected)continue;
        const pane=document.createElement('div');
        Object.assign(pane.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
        pane.append(el);layer.append(pane);
      }
      if(!layer.childElementCount)return;
      layer.style.filter=stage.style.getPropertyValue('--ao-display-filter')||'none';
      view.after(layer);fadeLayer=layer;
      fadeAnim=layer.animate([{opacity:1},{opacity:0}],{duration:112,easing:'cubic-bezier(.32,0,.2,1)'});
      fadeAnim.onfinish=()=>{if(fadeLayer===layer)finishFade()};
    };
  }
  window.addEventListener('resize',finishFade);
  view.addEventListener('pointerdown',finishFade,{passive:true});
  let addressTimer;
  function savePage(k){
    save('page',k);clearTimeout(addressTimer);
    const update=()=>{if(n===k&&location.hash!=='#p='+k)try{history.replaceState(null,'','#p='+k)}catch{}};
    if(flowing())addressTimer=setTimeout(update,100);else update();
  }
  show=async function(p,point=null){
    if(!m||!Number.isFinite(Number(p)))return;
    const target=Math.max(1,Math.min(m.pages.length,Math.trunc(Number(p))));
    const previous=lastVisible,tracking=following;
    if(target===previous&&!view.hasAttribute('aria-busy')&&!paper.hidden){n=target;controls();if(point)positionOnOpen(false,point);return}
    const t=++seq;
    if(!tracking){stopScrollTween();resetMotion()}
    busy=!tracking;
    if(previous&&target!==previous&&!tracking)edgeSeek.pulse(target);
    n=target;nativePages.select(target);
    view.classList.add('loading');view.setAttribute('aria-busy','true');view.dataset.preparing='1';
    status.hidden=true;
    const waiting=setTimeout(()=>{
      if(t!==seq||tracking)return;
      status.classList.toggle('floating',!paper.hidden);
      status.textContent='Завантаження сторінки '+target+'…';status.hidden=false;
    },previous?300:80);
    try{
      let pages;
      for(let attempt=0;;attempt++){
        const plan=pagePlan(target);
        try{
          // During a fling, a neighbor can still be on screen after LRU eviction.
          const adjacent=tracking&&stage.querySelector('.neighbor[data-k="'+target+'"] canvas');
          if(adjacent&&adjacent.dataset.frame===plan[0].key)pages=[adjacent];
          else pages=await Promise.all(plan.map(s=>nativePages.request(s)));
          if(t!==seq)return;
          if(plan.map(s=>s.key).join('/')!==pagePlan(target).map(s=>s.key).join('/')){
            if(attempt<2)continue;
            if(pages.length!==(spread()&&pageFrames[target]?2:1))return show(target);
          }
          break;
        }catch(error){
          if(t!==seq)return;
          if(attempt)throw error;
          if(error.name!=='AbortError')await nativePages.invalidate(target);
          if(t!==seq)return;
        }
      }
      const old=previous&&!paper.hidden&&target!==previous?outgoing():null;
      const startTop=view.scrollTop;
      const canGlide=!point&&flowing()&&!tracking&&!motion.matches&&zoom<=1.01&&Math.abs(previous-target)===1;
      $('hits').replaceChildren();$('links').replaceChildren();
      const oldPage=$('pageSurface');
      nativePages.mount(pages[0]);
      preparedRight=pages[1]||(flowing()?oldPage:null);
      paper.hidden=false;delete view.dataset.preparing;
      try{fit()}finally{preparedRight=null}
      img.alt='Сторінка '+target;
      lastVisible=target;status.hidden=true;
      controls();edgeSeek.sync(target);positionOnOpen(tracking,point);savePage(target);recentPlaces.settled(target);
      if(canGlide&&Math.abs(view.scrollTop-startTop)<=view.clientHeight*2)glideToPage(startTop,view.scrollTop);
      old?.();
      links(target,t);paintHits();waitForReading();nativePages.warm(target);
    }catch(error){
      if(t!==seq)return;
      console.error('Native PDF page',target,error);
      paper.hidden=true;stage.hidden=true;fitted=null;status.hidden=false;
      status.textContent='Не вдалося завантажити сторінку. Натисніть для повтору.';
    }finally{
      clearTimeout(waiting);
      if(t===seq){
        busy=false;delete view.dataset.preparing;
        status.classList.remove('floating');view.classList.remove('loading');view.removeAttribute('aria-busy');
        if(!paper.hidden){nativePages.schedule(n);if(flowing())scheduleFollow()}
      }
    }
  };
