// Track recent velocity, not total gesture length. Integrate by time, preserving
// fractional pixels so 60 Hz and 120 Hz displays have the same stopping distance.
function drift(end){
  if(motion.matches||clock()-end.time>95)return;
  const free=flowing()&&zoom<=1.01;
  const speed=Math.abs(end.vy);
  const boost=free?Math.min(1,Math.max(0,(speed-.5)/2.5)):0;
  const tau=180+180*boost;
  const vx=end.vx,vy=end.vy*(1+.46*boost);
  if(Math.hypot(vx,vy)<.14)return;
  const verticalLimit=Math.min(2700,view.clientHeight*3.25);
  const dx=vx*tau,dy=Math.max(-verticalLimit,Math.min(verticalLimit,vy*tau));
  const left=view.scrollLeft,top=view.scrollTop,start=clock();
  const maxX=view.scrollWidth-view.clientWidth,maxY=view.scrollHeight-view.clientHeight;
  const clamp=(v,limit)=>Math.max(0,Math.min(limit,v));
  function step(now){
    const decay=Math.exp(-Math.max(0,now-start)/tau),travel=1-decay;
    const x=clamp(left-dx*travel,maxX),y=clamp(top-dy*travel,maxY);
    view.scrollLeft=x;view.scrollTop=y;
    const rest=Math.max(Math.abs(x-clamp(left-dx,maxX)),Math.abs(y-clamp(top-dy,maxY)));
    if(rest>3&&Math.max(Math.abs(dx),Math.abs(dy))*decay/tau>.045)coast=requestAnimationFrame(step);
    else coast=0;
  }
  coast=requestAnimationFrame(step);
}
function single(pt,type,link=false){
  const turn=zoom<=1.01&&view.scrollWidth<=view.clientWidth+3;
  return {type,origin:pt,last:pt,time:clock(),start:clock(),vx:0,vy:0,link,
    left:view.scrollLeft,top:view.scrollTop,swipe:turn,
    vertical:turn&&!flowing()&&view.scrollHeight<=view.clientHeight+3};
}
function startTouch(e){
  e.stopImmediatePropagation();
  const wasMoving=!!coast;
  flush();stopKinetics();
  if(!m||paper.hidden||edgeSeek.active){g=null;return}
  const p=pts(e);
  if(p.length>=2){if(busy)return;e.preventDefault();pinch(...p)}
  else if(p.length===1){g=single(p[0],'pending',linkTarget(e));g.brake=wasMoving}
}
function moveTouch(e){
  e.stopImmediatePropagation();
  if(!g||busy&&g.type!=='swipe'&&g.type!=='pending')return;
  const p=pts(e);
  if(p.length>=2){
    if(busy)return;if(g.type!=='pinch')pinch(...p);
    g.pair=p;
  }else if(p.length===1&&g.type!=='pinch'){
    const pt=p[0],dx=pt.x-g.origin.x,dy=pt.y-g.origin.y;
    if(g.type==='pending'){
      if(Math.hypot(dx,dy)<8)return;
      g.alongY=g.vertical&&Math.abs(dy)>1.25*Math.abs(dx);
      g.type=g.alongY||g.swipe&&Math.abs(dx)>1.35*Math.abs(dy)?'swipe':'pan';
      lastTap=null;
    }
    const now=clock(),dt=Math.max(6,now-g.time);
    const speed=flowing()&&zoom<=1.01?4.6:2.6;
    const v=(prev,d)=>(dt>85?0:.36*prev)+.64*Math.max(-speed,Math.min(speed,d/dt));
    g.vx=v(g.vx,pt.x-g.last.x);g.vy=v(g.vy,pt.y-g.last.y);
    g.last=pt;g.time=now;
  }else return;
  e.preventDefault();hideBars();
  if(!frame)frame=requestAnimationFrame(renderMove);
}
function endTouch(e){
  e.stopImmediatePropagation();
  if(!g)return;
  flush();
  const end=g,p=pts(e),t=e.changedTouches[0];
  if(p.length>=2){pinch(...p);return}
  if(p.length===1){g=single(p[0],'pan');blocked=clock()+300;return}
  g=null;
  if(end.type==='pending'){
    if(end.brake){e.preventDefault();blocked=clock()+320;lastTap=null;return}
    if(end.link||!t||clock()-end.start>400){lastTap=null;blocked=0;return}
    e.preventDefault();blocked=clock()+420;
    const point={x:t.clientX,y:t.clientY,at:clock()};
    if(lastTap&&point.at-lastTap.at<315&&distance(lastTap,point)<34){
      clearTimeout(clickTimer);lastTap=null;hideBars();tapZoom(point.x,point.y)
    }else{
      lastTap=point;clickTimer=setTimeout(()=>{lastTap=null;toggleBars()},315)
    }
    return;
  }
  e.preventDefault();blocked=clock()+320;
  if(end.type==='swipe'&&t){
    const dx=t.clientX-end.origin.x,dy=t.clientY-end.origin.y;
    const delta=end.alongY?dy:dx,len=Math.abs(delta),cross=Math.abs(end.alongY?dx:dy);
    const flick=len>=25&&len/Math.max(1,clock()-end.start)>.46;
    const threshold=Math.min(78,(end.alongY?view.clientHeight:view.clientWidth)*.15);
    if((flick||len>threshold)&&len>1.3*cross){
      const target=Math.max(1,Math.min(m.pages.length,n+(delta<0?1:-1)*stepPage()));
      edgeSeek.pulse(target);
      if(target!==n)show(target);
    }
  }else if(end.type==='pan')drift(end);
  else if(end.type==='pinch'&&Math.abs(zoom-1)<.04){zoom=1;fit();centerPageHorizontal()}
}
