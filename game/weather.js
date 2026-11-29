"use strict";
globalThis.BridgeWeather=(()=>{
  const W=480,H=180,TAU=2*Math.PI;
  // Regions follow the actual painting: willow tips, sunlit oak crowns and open water.
  // Warp successive rows around their roots. A feathered edge joins the moving
  // brushwork to the same pigment in the still plate without a visible rectangle.
  const regions=[
    {x:119,y:0,w:261,h:47,kind:"cloud",gain:1,
      outline:[[127,0],[378,0],[375,28],[348,38],[313,29],[286,34],[268,44],[246,34],[220,25],[206,29],[184,24],[157,32],[125,38]]},
    {x:16,y:0,w:127,h:45,kind:"oak",gain:2.25,
      outline:[[16,0],[143,0],[132,12],[103,18],[84,25],[66,26],[54,38],[33,40],[20,29]]},
    {x:0,y:34,w:31,h:37,kind:"oak",gain:1.2},
    {x:370,y:0,w:110,h:64,kind:"willow",gain:1.35},
    {x:242,y:42,w:16,h:35,kind:"poplar",gain:.64,
      outline:[[243,72],[246,61],[246,52],[249,43],[252,51],[253,57],[256,65],[256,73],[251,77]]},
    {x:254,y:48,w:16,h:30,kind:"poplar",gain:.56,
      outline:[[255,73],[257,61],[258,53],[261,49],[264,57],[267,67],[268,74],[262,78]]},
    {x:126,y:117,w:225,h:63,kind:"river",gain:.40},
    {x:0,y:99,w:26,h:58,kind:"leaf",gain:3.1,
      outline:[[0,102],[7,100],[12,107],[14,116],[21,120],[26,142],[22,157],[0,157]]},
    {x:0,y:147,w:32,h:33,kind:"leaf",gain:2.5},
    {x:83,y:131,w:36,h:49,kind:"leaf",gain:2.45,
      outline:[[84,151],[91,141],[93,132],[98,137],[104,137],[109,149],[116,155],[119,180],[83,180]]},
    {x:443,y:114,w:37,h:66,kind:"leaf",gain:2.9,
      outline:[[443,154],[452,142],[456,126],[465,123],[472,114],[480,115],[480,180],[443,180]]}
  ];
  const TAU_THIRD=TAU/3;
  const breeze=t=>.78+.28*Math.sin(t*.63-.5)+.16*Math.sin(t*1.27+1.6);
  const layers=[];
  let texture,clock=0,last=null,frameAt=-1,paused=false;
  const motion=matchMedia("(prefers-reduced-motion: reduce)");
  // Trace the load-bearing wood against the original 2048-pixel painting.
  // Remove it both before displacement (no duplicate bark) and after (no
  // sliding leaf texture over the fork). The still painting supplies the bark.
  const bark=new Path2D();
  function wood(outline){
    const k=W/2048;
    outline.forEach(([x,y],i)=>{if(i)bark.lineTo(x*k,y*k);else bark.moveTo(x*k,y*k);});
    bark.closePath();
  }
  wood([[0,299],[15,230],[38,192],[53,160],[47,130],[31,82],[29,37],[20,4],[32,0],
    [48,32],[55,74],[74,129],[82,147],[99,121],[109,88],[107,47],[93,17],[90,0],
    [113,0],[126,34],[129,67],[148,57],[176,27],[201,5],[213,0],[242,0],[231,13],
    [206,31],[179,52],[168,70],[181,69],[211,62],[233,48],[250,28],[268,14],[280,17],
    [262,38],[252,50],[274,48],[304,40],[316,45],[297,59],[266,66],[246,68],[229,79],
    [207,89],[180,95],[161,107],[150,125],[137,146],[123,154],[106,178],[92,211],
    [80,241],[73,270],[77,293],[87,304],[56,307],[30,300],[0,309]]);
  wood([[1910,326],[1927,300],[1931,267],[1927,240],[1917,218],[1903,197],[1881,180],
    [1857,169],[1844,169],[1836,162],[1853,157],[1878,164],[1894,171],[1888,151],
    [1892,146],[1904,167],[1907,179],[1923,196],[1934,210],[1940,219],[1941,197],
    [1947,168],[1951,158],[1954,167],[1952,190],[1954,223],[1964,240],[1974,228],
    [1982,209],[1986,179],[1992,160],[1998,156],[1994,183],[1994,203],[2006,186],
    [2020,170],[2048,156],[2048,169],[2028,179],[2011,195],[2000,219],[2012,212],
    [2035,194],[2048,188],[2048,197],[2027,212],[2009,228],[1985,251],[1971,264],
    [1966,288],[1974,306],[1991,322],[1963,324],[1945,315],[1932,327]]);
  function prepare(img,r){
    const scale=img.naturalWidth/W,w=Math.ceil(r.w*scale),h=Math.ceil(r.h*scale);
    const paper=document.createElement("canvas");paper.width=w;paper.height=h;
    const c=paper.getContext("2d");
    c.drawImage(img,r.x*scale,r.y*scale,r.w*scale,r.h*scale,0,0,w,h);
    c.globalCompositeOperation="destination-in";
    function feather(vertical){
      const grad=vertical?c.createLinearGradient(0,0,0,h):c.createLinearGradient(0,0,w,0);
      const start=vertical?r.y:r.x,end=start+(vertical?r.h:r.w);
      grad.addColorStop(0,start===0?"#000":"transparent");grad.addColorStop(.16,"#000");
      grad.addColorStop(.81,"#000");grad.addColorStop(1,end>=(vertical?H:W)?"#000":"transparent");
      c.fillStyle=grad;c.fillRect(0,0,w,h);
    }
    feather(false);feather(true);
    if(r.outline){
      const mask=document.createElement("canvas");mask.width=w;mask.height=h;
      const ink=mask.getContext("2d");
      ink.filter="blur("+Math.round(scale*1.2)+"px)";
      ink.beginPath();
      r.outline.forEach(([x,y],i)=>{
        const px=(x-r.x)*scale,py=(y-r.y)*scale;
        if(!i)ink.moveTo(px,py);else ink.lineTo(px,py);
      });
      ink.closePath();ink.fill();c.drawImage(mask,0,0);
    }
    if(r.kind==="oak" || r.kind==="willow"){
      c.setTransform(scale,0,0,scale,-r.x*scale,-r.y*scale);
      c.globalCompositeOperation="destination-out";c.fill(bark);
      c.lineWidth=1.4;c.stroke(bark);
    }
    return paper;
  }
  function cloudDrift(c,r,img,light){
    // Two overlapping slow eastward passes keep the sky in motion across loop boundaries.
    // The cutout follows the ridgeline; the village and distant peaks stay stationary.
    for(const pass of light){
      c.globalAlpha=pass.weight;
      c.drawImage(img,r.x+pass.dx,r.y,r.w,r.h);
    }
    c.globalAlpha=1;
  }
  function windPatch(c,r,img,t,gust,light){
    if(r.kind==="cloud"){cloudDrift(c,r,img,light);return;}
    if(r.kind==="river"){c.save();BridgeWater.clipSurface(c);}
    const n=Math.ceil(r.h/2),step=r.h/n;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;
      const wave=Math.sin(t*1.58-i*.059+r.x*.018)+.29*Math.sin(t*2.7+i*.074);
      let shift=wave*gust*r.gain;
      if(r.kind==="willow")shift*=.16+u*u*1.8;
      if(r.kind==="oak")shift*=.72+.44*Math.sin(u*Math.PI);
      if(r.kind==="leaf" || r.kind==="poplar")shift*=(1-u)*(1-u);
      if(r.kind==="river")shift=Math.sin(t*1.15+i*.49)*(.48+.79*u)*gust;
      c.drawImage(img,0,i*img.height/n,img.width,img.height/n,r.x+shift,r.y+i*step,r.w,step+.04);
    }
    if(r.kind==="river")c.restore();
  }
  function reed(c,x,y,height,lean,t,seed,blossom){
    const wind=breeze(t-x*.012),sway=wind*(Math.sin(t*1.64-x*.035)+.24*Math.sin(t*2.55+seed))*height*.24;
    const tip={x:x+lean+sway,y:y-height+Math.abs(sway)*.13};
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+lean*.19,y-height*.52,tip.x,tip.y);
    c.strokeStyle="#586f5b";c.lineWidth=.37;c.stroke();
    for(const k of [0,1]){
      const s=k?1:-1,by=y-height*(.19+k*.16),bx=x+lean*.1;
      c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+s*2.4+sway*.26,by-2.8,bx+s*(3.5+k)+sway*.77,by-3.7);
      c.quadraticCurveTo(bx+s*2,by-1.2,bx,by);c.fillStyle=k?"#a6ae70":"#72895e";c.fill();
    }
    if(blossom){
      for(let i=0;i<3;i++){
        const a=i*TAU_THIRD-.3;
        c.beginPath();c.ellipse(tip.x+.69*Math.cos(a),tip.y+.72*Math.sin(a),.62,1.17,a+.3+sway*.035,0,TAU);
        c.fillStyle=["#8574a4","#b695ba","#ead2ce"][i];c.fill();
      }
      c.fillStyle="#f1ce85";c.fillRect(tip.x-.17,tip.y-.18,.34,.36);
    } else {
      c.beginPath();c.ellipse(tip.x,tip.y,.37,1.4,lean*.055+sway*.07,0,TAU);
      c.fillStyle="#a59672";c.fill();
    }
  }
  function swallow(c,x,y,size,phase,heading){
    c.save();c.translate(x,y);c.scale(size*heading,size);
    const beat=Math.sin(phase),wing=-1.22-2.15*beat;
    c.fillStyle="#676979";c.beginPath();c.moveTo(.25,0);
    c.quadraticCurveTo(-.3,wing*.83,-1.78,wing*.85+.42);
    c.quadraticCurveTo(-.83,wing*.2,-.5,.3);c.fill();
    c.fillStyle="#454e62";c.beginPath();c.moveTo(.62,-.08);
    c.quadraticCurveTo(-.10,wing*.94,-2.8,wing);
    c.quadraticCurveTo(-1.34,wing*.62,-.74,.28);
    c.lineTo(-1.8,.94);c.lineTo(-1.08,.25);c.lineTo(-2.38,.49);
    c.lineTo(-.88,-.11);c.quadraticCurveTo(0,-.36,.72,-.28);
    c.lineTo(1.34,-.13);c.lineTo(.58,.12);c.fill();
    c.strokeStyle="#e7d7b3";c.lineWidth=.17;c.beginPath();c.moveTo(-.54,.19);c.lineTo(.48,.05);c.stroke();
    c.restore();
  }
  function birds(c,t){
    const interval=23,cycle=Math.floor(t/interval),elapsed=t-cycle*interval;
    const heading=cycle%2?-1:1;
    for(let i=0;i<3;i++){
      const u=(elapsed-1.4-i*.56)/(11.2+i*.40);
      if(u<0||u>1)continue;
      const x=heading>0?-5+490*u:485-490*u;
      const y=37-i*2.4-11*Math.sin(u*Math.PI)+2.1*Math.sin(u*TAU*1.56+i*.79)+cycle%3*1.8;
      // A few quick flaps followed by a glide; each bird carries its own rhythm.
      const p=elapsed*(4.0+i*.13)+i;
      const flap=(p%4.9)<2.9?p*4.2:Math.PI*.68;
      swallow(c,x,y,.85+i*.12,flap,heading);
    }
  }
  const glints=[];
  for(const [x,y,rx,ry,n] of [[185,156,56,19,41],[260,158,48,20,54],[311,130,38,17,44],[254,112,18,4,13],[132,129,16,6,13]]){
    for(let i=0;i<n;i++){
      const a=i*2.39996+x,rad=Math.sqrt((i+.5)/n);
      glints.push([x+rad*rx*Math.cos(a),y+rad*ry*Math.sin(a),a,1+(i*13%18)*.23]);
    }
  }
  function sunOnWater(c,t,illumination){
    c.save();BridgeWater.clipSurface(c);
    c.lineCap="round";
    for(const [x,y,phase,size] of glints){
      const crest=Math.sin(x*.062-y*.17-t*1.48+.8*Math.sin(phase+t*.4));
      const light=Math.max(0,crest),drift=Math.sin(t*.83+phase)*2.1;
      const left=x+drift,cy=y+.58*Math.sin(t*1.2+phase),len=size*(.55+light);
      c.globalAlpha=.17+light*.36;
      c.strokeStyle="#507e89";c.lineWidth=.49;
      c.beginPath();c.moveTo(left-.5,cy+.54);c.quadraticCurveTo(left+len*.4,cy+.26,left+len*.88,cy+.48);c.stroke();
      c.globalAlpha=(.18+light*.72)*(1-.65*BridgeSunlight.shadowAt(x,y,illumination));
      c.strokeStyle=phase%3>1.5?"#fff0ba":"#d8eee0";c.lineWidth=.32+light*.32;
      c.beginPath();c.moveTo(left,cy);c.quadraticCurveTo(left+len*.35,cy-.33,left+len,cy-.09);c.stroke();
    }
    c.restore();
  }
  function render(layer,t){
    const {canvas,c}=layer;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width)return;
    const w=Math.min(2400,Math.max(1,Math.round(rect.width*(window.devicePixelRatio||1))));
    const h=Math.round(w*H/W);
    if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h;}
    c.setTransform(w/W,0,0,h/H,0,0);c.clearRect(0,0,W,H);
    const gust=breeze(t),light=BridgeSunlight.lightAt(t);
    if(texture)for(let i=0;i<regions.length;i++)windPatch(c,regions[i],texture[i],t,gust,light);
    c.save();c.globalCompositeOperation="destination-out";c.fill(bark);c.restore();
    sunOnWater(c,t,light);
    for(const [x,y,h,lean,seed,flower] of plants)reed(c,x,y,h,lean,t,seed,flower);
    birds(c,t);
    BridgeSunlight.paint(layer.shade,light);
  }
  const plants=[];
  for(const [x,y,count] of [[1,81,8],[22,81,8],[52,80,7],[11,151,9],[3,167,11],[8,179,9],[96,175,14],
      [122,112,5],[361,178,9],[429,81,9],[465,80,8],[466,179,14],[478,159,10]]){
    for(let i=0;i<count;i++){
      const v=(i*7+x)%15,off=Math.sin(i*12.9+x)*6.4;
      const h=y<115?3.4+v*.26:7+v*.57;
      plants.push([x+off,y+Math.sin(i*3.7)*2.4,h,off*.4+Math.sin(i)*1.5,i+x,i%4===0]);
    }
  }
  function tick(now){
    if(last!==null && !paused && !document.hidden && !motion.matches)clock+=Math.min(.08,(now-last)/1000);
    last=now;
    if(!document.hidden && (frameAt===-1 || (!paused && !motion.matches && now-frameAt>=1000/30))){
      for(const layer of layers)render(layer,clock);
      frameAt=now;
    }
    requestAnimationFrame(tick);
  }
  function install(){
    for(const scene of document.querySelectorAll("canvas[data-landscape]")){
      const canvas=document.createElement("canvas");canvas.className="weather";canvas.setAttribute("aria-hidden","true");
      scene.before(canvas);
      const shadows=document.createElement("canvas");shadows.className="cloud-shadow";
      shadows.width=W;shadows.height=H;shadows.setAttribute("aria-hidden","true");scene.after(shadows);
      layers.push({canvas,c:canvas.getContext("2d"),shade:shadows.getContext("2d")});
      new ResizeObserver(()=>{frameAt=-1;}).observe(scene);
    }
    const img=new Image();
    img.onload=()=>{texture=regions.map(r=>prepare(img,r));frameAt=-1;};
    img.src=document.getElementById("truckSprite").src.replace("ballast-truck.png","salt-ridge.png");
    motion.addEventListener("change",()=>{frameAt=-1;});
    document.addEventListener("visibilitychange",()=>{last=null;});
    requestAnimationFrame(tick);
  }
  install();
  return {setPaused(value){paused=value;}};
})();
