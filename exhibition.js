// Desktop Safari 26.3 / Chromium 158, 2026-11-27. Phase follows the animation clock.
// https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame
// https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const title = $('#letters'), paper = $('#paper'), hero = $('.hero');
  const profile = $('#profile-drawing'), ribbons = $('#torsion-lines');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI * 2;
  const clamp = (x, a=0, b=1) => Math.max(a, Math.min(b,x));

  // The six cut shapes are drawn on a common cap-height, including their counters.
  const shapes = {
    C: [105,'M104 33 L80 40 C76 26 69 21 56 21 C37 21 27 34 27 56 C27 79 37 92 56 92 C69 92 76 85 81 72 L105 79 C98 102 81 115 55 115 C22 115 0 93 0 57 C0 21 22 0 55 0 C79 0 97 11 104 33Z'],
    R: [104,'M1 2 H58 C85 2 101 15 101 37 C101 53 93 64 79 70 L104 113 H75 L54 75 H27 V113 H1Z M27 23 V55 H55 C68 55 75 50 75 39 C75 28 68 23 55 23Z'],
    E: [87,'M1 2 H86 V24 H27 V45 H79 V66 H27 V91 H87 V113 H1Z'],
    A: [113,'M0 113 L41 2 H72 L113 113 H85 L77 88 H35 L27 113Z M42 67 H70 L56 25Z'],
    S: [100,'M97 27 L74 35 C71 25 63 20 49 20 C37 20 30 25 30 32 C30 40 38 43 57 47 C80 51 99 59 99 80 C99 103 79 115 52 115 C25 115 6 104 0 83 L24 75 C28 88 38 94 53 94 C65 94 73 90 73 82 C73 74 65 71 46 67 C20 62 4 53 4 34 C4 12 24 0 49 0 C74 0 90 9 97 27Z']
  };
  const glyphs = [...'CREASE'].map(letter=>({w:shapes[letter][0], shape:new Path2D(shapes[letter][1])}));
  const spacing=4, units=glyphs.reduce((sum,g)=>sum+g.w,0)+spacing*(glyphs.length-1);
  const ctx=title.getContext('2d');
  let frame=0, start=null, activeTime=0, prior=null, heroVisible=true, needsPaint=true, lastPaper=-Infinity;
  let lean=0, desiredLean=0;

  function size(canvas, maximum) {
    const rect=canvas.getBoundingClientRect();
    if(!rect.width || !rect.height) return;
    const scale=Math.min(devicePixelRatio||1, maximum/rect.width);
    const w=Math.round(rect.width*scale), h=Math.round(rect.height*scale);
    if(canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
  }

  function masthead(intro,scroll) {
    const sx=title.width/units, sy=title.height/115;
    ctx.setTransform(sx,0,0,sy,0,0);
    ctx.clearRect(0,0,units,115);
    let offset=0;
    glyphs.forEach((glyph,i)=>{
      const t=clamp(intro*1.65-i*.092);
      const fold=(1-t)**3*.82+scroll*.35;
      const seam=62;
      ctx.save(); ctx.translate(offset,0);
      ctx.fillStyle='#191b18';
      ctx.save(); ctx.beginPath(); ctx.rect(-1,-1,glyph.w+2,seam+1.25); ctx.clip();
      ctx.fill(glyph.shape,'evenodd'); ctx.restore();
      ctx.save();
      ctx.translate(0,seam);
      ctx.transform(1,0,-fold*.37,1-fold*.83,0,0);
      ctx.translate(0,-seam);
      ctx.beginPath(); ctx.rect(-1,seam,glyph.w+2,116-seam); ctx.clip();
      const ink=Math.round(25+fold*93);
      ctx.fillStyle='rgb('+ink+','+(ink+2)+','+(ink-1)+')';
      ctx.fill(glyph.shape,'evenodd'); ctx.restore();
      ctx.restore(); offset+=glyph.w+spacing;
    });
  }

  function sectionDiagram(phase) {
    const c=profile.getContext('2d'), w=profile.width, h=profile.height;
    c.clearRect(0,0,w,h);
    const y=h*.76, rise=(.41+.08*Math.sin(tau*phase))*h;
    const x0=w*.06, step=w*.88/9;
    c.strokeStyle='#a6a99e'; c.lineWidth=1; c.setLineDash([4,5]);
    c.beginPath(); c.moveTo(0,y); c.lineTo(w,y); c.stroke(); c.setLineDash([]);
    c.strokeStyle='#243ae8'; c.lineWidth=2.1; c.beginPath();
    for(let i=0;i<=9;i++) {
      const x=x0+step*i, yy=i%2===0 ? y : y-rise;
      if(i===0)c.moveTo(x,yy); else c.lineTo(x,yy);
    }
    c.stroke();
  }

  function torsionDiagram() {
    const c=ribbons.getContext('2d'), w=ribbons.width, h=ribbons.height;
    c.clearRect(0,0,w,h); c.lineWidth=1.1;
    for(let i=0;i<34;i++) {
      const t=i/33, x=w*(.055+.89*t), mid=h*(.5+.12*Math.sin(tau*t));
      const angle=t*Math.PI*1.3-.92, dx=Math.sin(angle)*w*.075, dy=Math.cos(angle)*h*.37;
      c.strokeStyle=i%5===0?'#a03b27':'#717267'; c.beginPath(); c.moveTo(x-dx,mid-dy);
      c.lineTo(x+dx,mid+dy); c.stroke();
    }
  }

  function paint(timestamp,force=false) {
    frame=0;
    if(start===null)start=timestamp;
    if(prior!==null && !document.hidden && heroVisible && !reduced.matches)activeTime+=Math.min(0.085,Math.max(0,(timestamp-prior)/1000));
    prior=timestamp;
    const bounds=hero.getBoundingClientRect();
    const scroll=clamp(-bounds.top/bounds.height);
    const intro=reduced.matches || document.hidden ? 1 : clamp((timestamp-start)/1040);
    if(force || needsPaint || (heroVisible && intro<1.1 && timestamp-start<1150)) masthead(intro,reduced.matches?0:scroll);
    if(heroVisible || force) {
      const phase=reduced.matches ? .13 : (activeTime/8.5+.13)%1;
      if(force || needsPaint || timestamp-lastPaper>=32) {
        lean+=(desiredLean-lean)*.09;
        if(window.CreaseStudy) {
          window.CreaseStudy.draw(paper,phase,reduced.matches ? 0 : lean);
          $('.hero-art').classList.add('ready');
        }
        sectionDiagram(phase);
        lastPaper=timestamp;
      }
    }
    if(needsPaint || force) {
      for(const plate of document.querySelectorAll('.plate')) {
        const rect=plate.getBoundingClientRect();
        const offset=reduced.matches?0:clamp((innerHeight*.5-rect.top-rect.height*.5)/innerHeight,-1,1)*18;
        plate.style.setProperty('--dy',offset.toFixed(1)+'px');
      }
      if(!reduced.matches) $('.hero-art').style.translate='0 '+(scroll*37).toFixed(1)+'px';
      else $('.hero-art').style.translate='none';
    }
    needsPaint=false;
    if(!document.hidden && !reduced.matches && heroVisible) wake();
  }
  function wake(){ if(!frame && !document.hidden) frame=requestAnimationFrame(paint); }
  function invalidate(){ needsPaint=true; wake(); }
  function resize(){
    if(frame) cancelAnimationFrame(frame);
    size(title,3200); size(paper,1250);
    needsPaint=true; paint(performance.now(),true); $('#wordmark').classList.add('drawn');
  }

  hero.addEventListener('pointermove',event=> { desiredLean=clamp(event.clientX/innerWidth*2-1,-1,1); });
  hero.addEventListener('pointerleave',()=> { desiredLean=0; });
  window.addEventListener('scroll',invalidate,{passive:true});
  window.addEventListener('resize',resize);
  reduced.addEventListener('change',()=>{ prior=null; invalidate(); });
  document.addEventListener('visibilitychange',()=>{
    prior=null;
    if(document.hidden) { if(frame) cancelAnimationFrame(frame); frame=0; }
    else invalidate();
  });
  const observer=new IntersectionObserver(entries=>{
    heroVisible=entries[0].isIntersecting; prior=null; invalidate();
  });
  observer.observe(hero);

  // Project adjacent strips of the same print. Their shared edges keep the image
  // continuous as the accordion's width expands and the valley shadows recede.
  function unfoldPrint() {
    const figure=$('.red-print'), image=figure.querySelector('img');
    if(!image.complete || !image.naturalWidth || reduced.matches || document.hidden) return;
    const rect=figure.getBoundingClientRect();
    const w=Math.round(Math.min(rect.width*(devicePixelRatio||1),1440));
    const h=Math.round(w*rect.height/rect.width);
    const print=document.createElement('canvas'), curtain=document.createElement('canvas');
    print.width=curtain.width=w; print.height=curtain.height=h;
    const scale=Math.max(w/image.naturalWidth,h/image.naturalHeight)*1.075;
    const iw=image.naturalWidth*scale, ih=image.naturalHeight*scale;
    const dy=parseFloat(getComputedStyle(figure).getPropertyValue('--dy'))||0;
    print.getContext('2d').drawImage(image,(w-iw)/2,(h-ih)/2+dy*w/rect.width,iw,ih);
    curtain.className='unfold'; curtain.setAttribute('aria-hidden','true'); figure.append(curtain);
    const painter=curtain.getContext('2d'), start=performance.now(), strips=16;
    const sw=w/strips, widths=new Float64Array(strips), angles=new Float64Array(strips);
    function step(now) {
      const t=clamp((now-start)/1250);
      if(t>=1 || document.hidden || reduced.matches) { curtain.remove(); return; }
      painter.setTransform(1,0,0,1,0,0);
      painter.fillStyle='#681a19'; painter.fillRect(0,0,w,h);
      let foldedWidth=0;
      for(let i=0;i<strips;i++) {
        const q=clamp(t*1.36-.30*i/(strips-1));
        angles[i]=1.15*(1-q*q*(3-2*q));
        widths[i]=sw*Math.cos(angles[i]); foldedWidth+=widths[i];
      }
      let x=(w-foldedWidth)*.52, y0=0;
      for(let i=0;i<strips;i++) {
        const width=widths[i], a=angles[i], y1=(i%2===0 ? -1 : 0)*Math.sin(a)*h*.031;
        painter.setTransform(width/sw,(y1-y0)/sw,0,1,x,y0);
        painter.drawImage(print,i*sw,0,sw,h,0,0,sw+.55,h);
        painter.fillStyle=i%2===0 ? 'rgba(11,4,8,'+(Math.sin(a)*.44)+')' : 'rgba(255,157,111,'+(Math.sin(a)*.12)+')';
        painter.fillRect(0,0,sw+.55,h);
        x+=width; y0=y1;
      }
      requestAnimationFrame(step);
    }
    step(start);
  }

  const reveal=new IntersectionObserver(entries=>{
    for(const entry of entries) {
      if(!entry.isIntersecting)continue;
      reveal.unobserve(entry.target);
      if(reduced.matches || document.hidden)continue;
      if(entry.target.id==='torsion') unfoldPrint();
      const headline=entry.target.querySelector('h2');
      headline.animate([{clipPath:'inset(0 0 72% 0)',transform:'translateY(22px)'},{clipPath:'inset(-12% -12% -12% -12%)',transform:'translateY(0)'}],
        {duration:830,easing:'cubic-bezier(.2,.81,.21,1)'});
    }
  },{threshold:.18});
  document.querySelectorAll('.plate').forEach(plate=>reveal.observe(plate));
  torsionDiagram(); resize();
})();
