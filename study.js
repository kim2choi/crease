/* Canvas 2D on Chrome 158 / Safari 26.3, checked 2026-11-27.
   https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/createLinearGradient */
(() => {
  'use strict';

  const turn = Math.PI * 2;
  const count = 82;
  const ctxCache = new WeakMap();
  const points = [-1, -.75, -.5, -.25, 0, .25, .5, .75, 1];
  const unit = (v) => {
    const n = Math.hypot(...v) || 1;
    return v.map(x => x / n);
  };
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const diff = (a,b) => a.map((x,i)=>x-b[i]);
  const light = unit([.51,.87,.72]);
  const view = unit([0,.49,.87]);
  const ramp = [[4,7,37],[9,17,73],[14,30,127],[25,49,189],[42,68,228],[68,96,246],[105,130,252],[149,166,255]];
  function pigment(value) {
    const n = Math.max(0,Math.min(ramp.length-1.001,value*(ramp.length-1)));
    const k = Math.floor(n), f = n-k;
    const rgb = ramp[k].map((v,i)=>Math.round(v*(1-f)+ramp[k+1][i]*f));
    return rgb;
  }

  function spine(t,motion) {
    const a=t*turn;
    return [(t-.5)*650*(1+.065*motion)+78*Math.sin(a-.2)+motion*24*Math.sin(a+.16),
      137+30*Math.cos(t*Math.PI)+29*Math.sin(a+.22)+7*motion*Math.sin(a),
      (t-.5)*230-105*Math.sin(a+.15)-motion*12*Math.sin(a)];
  }

  function ridge(n,motion,lean) {
    const t=n/count, a=t*turn;
    const center=spine(t,motion);
    const tangent=unit(diff(spine(t+.001,motion),spine(t-.001,motion)));
    const horizontal=unit([-tangent[2],0,tangent[0]]);
    const upright=unit(cross(horizontal,tangent));
    const angle=1.28-2.4*t+.55*Math.sin(a+.1)+motion*(.32*Math.sin(t*Math.PI+.22)+.14*Math.cos(a+.13))+lean*.13;
    const across=horizontal.map((u,i)=>u*Math.cos(angle)+upright[i]*Math.sin(angle));
    const normal=unit(cross(tangent,across));
    const width=156+37*Math.cos(a-.37)-58*Math.exp(-(((t-.53)/.143)**2));
    const dir=n%2 ? 1 : -1;
    return points.map(v=>{
      const reach=width*v*(1+.055*Math.sin(v*1.5+a));
      const fold=dir*(9.2+8.8*(v+1)/2+2*Math.cos(a))*(1+.08*motion);
      const sweep=21*Math.sin((v+1)*Math.PI*.5+t*2.3)+6.4*v*v;
      return center.map((x,i)=>x+across[i]*reach+normal[i]*(fold+sweep)+tangent[i]*v*6*Math.sin(a));
    });
  }

  function screen(p,lean) {
    const yaw=.018+lean*.09;
    const x=p[0]*Math.cos(yaw)-p[2]*Math.sin(yaw);
    const z=p[2]*Math.cos(yaw)+p[0]*Math.sin(yaw);
    const depth=(p[1]-125)*.49+z*.87;
    const perspective=1550/(1550-depth);
    return [434+x*perspective*1.04, 294+(-(p[1]-125)*.87+z*.49)*perspective*.84,depth];
  }

  function buffer(ctx,w,h) {
    let store=ctxCache.get(ctx);
    if(store && store.w===w && store.h===h) return store;
    const plate=document.createElement('canvas');
    plate.width=w;plate.height=h;
    const paint=plate.getContext('2d');
    const pixels=paint.createImageData(w,h);
    const shadow=document.createElement('canvas');
    shadow.width=300;shadow.height=200;
    const penumbra=document.createElement('canvas');
    penumbra.width=300;penumbra.height=200;
    const soft=penumbra.getContext('2d');
    const edgeFade=soft.createLinearGradient(0,0,300,0);
    edgeFade.addColorStop(0,'transparent');edgeFade.addColorStop(.075,'#000');edgeFade.addColorStop(.94,'#000');edgeFade.addColorStop(1,'transparent');
    const grain=new Int8Array(16384);
    let seed=938423;
    for(let n=0;n<grain.length;n++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      grain[n]=Math.round(((seed>>>24)-128)*.033);
    }
    store={w,h,plate,paint,pixels,shadow,penumbra,edgeFade,depth:new Float32Array(w*h),grain};
    ctxCache.set(ctx,store);
    return store;
  }

  function triangle(store,v0,v1,v2,c0,c1,c2) {
    const {w,h,depth,pixels,grain}=store;
    const x0=v0[0], y0=v0[1], ax=v1[0]-x0, ay=v1[1]-y0, bx=v2[0]-x0, by=v2[1]-y0;
    const det=ax*by-ay*bx;
    if(Math.abs(det)<.006) return;
    const inv=1/det, ux=by*inv, uy=-bx*inv, vx=-ay*inv, vy=ax*inv;
    const left=Math.max(0,Math.floor(Math.min(x0,v1[0],v2[0]))), right=Math.min(w-1,Math.ceil(Math.max(x0,v1[0],v2[0])));
    const top=Math.max(0,Math.floor(Math.min(y0,v1[1],v2[1]))), bottom=Math.min(h-1,Math.ceil(Math.max(y0,v1[1],v2[1])));
    const za=v1[2]-v0[2],zb=v2[2]-v0[2];
    const ra=c1[0]-c0[0],rb=c2[0]-c0[0],ga=c1[1]-c0[1],gb=c2[1]-c0[1],ba=c1[2]-c0[2],bb=c2[2]-c0[2];
    const bytes=pixels.data;
    for(let y=top;y<=bottom;y++){
      let u=(left+.5-x0)*ux+(y+.5-y0)*uy;
      let v=(left+.5-x0)*vx+(y+.5-y0)*vy;
      let pos=y*w+left;
      for(let x=left;x<=right;x++,pos++,u+=ux,v+=vx){
        if(u<0 || v<0 || u+v>1)continue;
        const z=v0[2]+u*za+v*zb;
        if(z<depth[pos])continue;
        depth[pos]=z;
        const g=grain[((y&127)<<7)+(x&127)], i=pos*4;
        bytes[i]=c0[0]+ra*u+rb*v+g;bytes[i+1]=c0[1]+ga*u+gb*v+g;
        bytes[i+2]=c0[2]+ba*u+bb*v+g;bytes[i+3]=255;
      }
    }
  }

  function fiber(store,a,b,color,weight) {
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const count=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*1.12);
    if(!count)return;
    const data=store.pixels.data,w=store.w;
    for(let i=0;i<=count;i++){
      const t=i/count, x=a[0]+t*dx,y=a[1]+t*dy,z=a[2]+t*(b[2]-a[2]);
      const px=Math.floor(x),py=Math.floor(y);
      for(let yy=py;yy<=py+1;yy++)for(let xx=px;xx<=px+1;xx++){
        if(xx<0||xx>=w||yy<0||yy>=store.h)continue;
        const pos=yy*w+xx;
        if(!data[4*pos+3] || z+2.2<store.depth[pos])continue;
        const alpha=weight*(1-Math.abs(x-xx))*(1-Math.abs(y-yy));
        const j=4*pos;
        for(let c=0;c<3;c++)data[j+c]+=(color[c]-data[j+c])*alpha;
      }
    }
  }

  function draw(canvas,phase,lean=0) {
    lean=Math.max(-1,Math.min(1,lean));
    const ctx=canvas.getContext('2d'), width=canvas.width,height=canvas.height;
    if(!width || !height) return;
    const factor=Math.min(width/900,height/600);
    const w=Math.max(1,Math.round(900*factor)), h=Math.max(1,Math.round(600*factor));
    const store=buffer(ctx,w,h);
    const motion=Math.sin(phase*turn);
    const vertices=Array.from({length:count+1},(_,n)=>ridge(n,motion,lean));
    const projected=vertices.map(row=>row.map(p=>{const s=screen(p,lean);return [s[0]*factor,s[1]*factor,s[2]];}));
    store.depth.fill(-Infinity);store.pixels.data.fill(0);
    for(let n=0;n<count;n++) {
      const a=vertices[n],b=vertices[n+1],top=n%2===1;
      const colors=points.map((v,j)=>{
        const lo=Math.max(0,j-1),hi=Math.min(points.length-1,j+1);
        const across=diff(a[hi],a[lo]);
        let normal=unit(cross(diff(b[j],a[j]),across));
        if(dot(normal,view)<0)normal=normal.map(x=>-x);
        const direct=Math.max(0,dot(normal,light)), sky=(normal[1]+1)*.5;
        const bounced=.09*Math.max(0,normal[0])+.04*Math.max(0,normal[2]);
        const tone=.17+.73*direct+.20*sky+bounced+.012*Math.sin(n*3.49)+.023*v
          -.075*Math.exp(-(((n/count-.53)/.17)**2))+.035*Math.sin(v*1.9+n*.026);
        return [pigment(tone*(top?1.03:.65)),pigment(tone*(top?.65:1.03))];
      });
      for(let j=0;j<points.length-1;j++){
        const p=projected[n],q=projected[n+1];
        triangle(store,p[j],q[j],q[j+1],colors[j][0],colors[j][1],colors[j+1][1]);
        triangle(store,p[j],q[j+1],p[j+1],colors[j][0],colors[j+1][1],colors[j+1][0]);
      }
    }
    const ridgeTint=[140,160,244],edgeTint=[229,225,209];
    for(let n=0;n<=count;n++){
      const p=projected[n];
      if(n%2 || n===0 || n===count)for(let j=0;j<points.length-1;j++) fiber(store,p[j],p[j+1],ridgeTint,.40);
      if(n<count){
        const next=projected[n+1],last=points.length-1;
        fiber(store,p[0],next[0],edgeTint,.69);fiber(store,p[last],next[last],edgeTint,.69);
      }
    }
    store.paint.putImageData(store.pixels,0,0);
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
    ctx.setTransform(factor,0,0,factor,(width-w)/2,(height-h)/2);
    const floor=Math.min(...vertices.map(row=>Math.min(...row.map(p=>p[1]))))-2;
    const shade=store.shadow.getContext('2d');
    shade.setTransform(1,0,0,1,0,0);shade.clearRect(0,0,300,200);
    shade.setTransform(1/3,0,0,1/3,0,0);
    const cast=p=>screen([p[0]-.37*(p[1]-floor),floor,p[2]-.21*(p[1]-floor)],lean);
    const edge=vertices.map(row=>[cast(row[0]),cast(row[row.length-1])]);
    shade.fillStyle='#151a2b';
    for(let n=0;n<count;n++) {
      const a=edge[n],b=edge[n+1];
      shade.beginPath();shade.moveTo(a[0][0],a[0][1]);shade.lineTo(b[0][0],b[0][1]);
      shade.lineTo(b[1][0],b[1][1]);shade.lineTo(a[1][0],a[1][1]);shade.fill();
    }
    const soft=store.penumbra.getContext('2d');
    soft.clearRect(0,0,300,200);
    soft.filter='blur(3.8px)';soft.drawImage(store.shadow,0,0);soft.filter='none';
    soft.globalCompositeOperation='destination-in';soft.fillStyle=store.edgeFade;
    soft.fillRect(0,0,300,200);soft.globalCompositeOperation='source-over';
    ctx.save();ctx.globalAlpha=.21;ctx.drawImage(store.penumbra,0,0,900,600);ctx.restore();
    const contact=ctx.createRadialGradient(0,0,0,0,0,1);
    contact.addColorStop(0,'rgba(22,22,41,.32)');contact.addColorStop(.48,'rgba(30,30,47,.12)');contact.addColorStop(1,'rgba(38,39,48,0)');
    for(let n=0;n<=count;n+=4) for(const q of [vertices[n][0],vertices[n][points.length-1]]) {
      const gap=q[1]-floor;
      if(gap>50)continue;
      const s=cast(q);
      ctx.save();ctx.translate(s[0],s[1]);ctx.rotate(.12);ctx.scale(16+gap*.7,4+gap*.31);
      ctx.globalAlpha=(1-gap/50)*.7;ctx.fillStyle=contact;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(store.plate,(width-w)/2,(height-h)/2);
  }
  window.CreaseStudy={draw};
})();
