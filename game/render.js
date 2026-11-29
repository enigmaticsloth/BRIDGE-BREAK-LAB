"use strict";
globalThis.BridgeView = (() => {
  // Layout and brush widths are in illustration units. All paths are rasterized at 5×.
  const width=480,height=180,density=5,scale=width/BridgeDesign.site.width;
  const stops=[[0,[80,133,148]],[.40,[130,164,152]],[.65,[213,186,111]],
    [.84,[222,141,84]],[1,[205,84,70]]];
  const heat=Array.from({length:101},(_,i)=>{
    const r=i/100;
    let k=1;while(k<stops.length-1 && r>stops[k][0])k++;
    const [lo,a]=stops[k-1],[hi,b]=stops[k],t=(r-lo)/(hi-lo);
    return "rgb("+a.map((v,j)=>Math.round(v+(b[j]-v)*t)).join(",")+")";
  });
  const paint={deck:"#789194",steel:"#70979b",wood:"#b18461"};
  const truck=document.getElementById("truckSprite");
  const point=p=>({x:p.x*scale,y:p.y*scale});
  const back=p=>({x:p.x+4.6,y:p.y-2.35});

  function line(c,a,b,color,size){
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.lineWidth=size;c.strokeStyle=color;c.stroke();
  }
  function face(c,points,color){
    c.beginPath();c.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function disk(c,x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function timber(c,length,thick){
    c.fillStyle="#6e5045";c.fillRect(0,thick*.2,length,.28);
    for(let x=2;x+4<length;x+=6.3){
      const y=Math.sin(x)*.5;
      line(c,{x,y},{x:x+3.7,y:y-.18},"#f1d09c",.20);
    }
  }
  function rail(c,a,b,m,color){
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<.01)return;
    const thick=m.mat==="deck"?2.55:m.mat==="wood"?2.18:1.98;
    c.save();c.translate(a.x,a.y);c.transform(dx/length,dy/length,-dy/length,dx/length,0,0);
    c.fillStyle="#384e58";c.fillRect(0,-thick*.54,length,thick*1.12);
    c.fillStyle=color;c.fillRect(0,-thick*.44,length,thick*.81);
    c.fillStyle="#ffe1a8";c.fillRect(0,-thick*.52,length,.24);
    if(m.mat==="wood")timber(c,length,thick);
    else {
      c.fillStyle="rgba(44,66,77,.35)";c.fillRect(0,.22,length,.33);
      c.fillStyle="rgba(220,239,216,.48)";c.fillRect(0,-.48,length,.24);
      for(let x=7;x<length-2;x+=9.2){
        c.fillStyle="#475e66";c.fillRect(x,.41,.38,.38);
        c.fillStyle="#dde4c8";c.fillRect(x,-.35,.37,.3);
      }
    }
    c.restore();
  }
  function deck(c,a,b){
    const f=back(a),g=back(b),dx=b.x-a.x,dy=b.y-a.y;
    face(c,[a,b,g,f],"#b5a589");
    line(c,f,g,"#f0deb2",.65);
    const n=Math.max(1,Math.round(Math.hypot(dx,dy)/3.8));
    for(let j=0;j<n;j++){
      const t=(j+.19)/n,p={x:a.x+t*dx,y:a.y+t*dy};
      line(c,p,back(p),j%3===0?"#7c7e75":"#969081",.25);
    }
    line(c,a,b,"#e5cea1",.5);
  }
  function bearing(c,p){
    const x=p.x,y=p.y,s=x<width/2?1:-1;
    c.save();c.translate(x,y);c.scale(s,1);
    face(c,[{x:-7.1,y:1.1},{x:3.6,y:1.1},{x:3.2,y:5.3},{x:2.5,y:6.4},{x:-7.1,y:5.3}],"#a18e7e");
    face(c,[{x:3.6,y:1.1},{x:7,y:-.9},{x:6.9,y:3.5},{x:3.2,y:5.3}],"#796f74");
    face(c,[{x:-7.4,y:1.1},{x:3.6,y:1.1},{x:7.1,y:-1},{x:-3.8,y:-1}],"#decba5");
    for(const [y,x0,x1] of [[2.7,-6.8,3.4],[4.5,-7,3.1],[5.5,-2.2,2.4]])
      line(c,{x:x0,y},{x:x1,y:y+.15},"#837a76",.22);
    for(const [x,y] of [[.1,1.2],[-4.5,2.8],[1.5,4.6]]){
      line(c,{x,y},{x:x-.19,y:y+1.45},"#877d75",.22);
      line(c,{x:x+.42,y:y+.2},{x:x+1.6,y:y+.17},"#d8bf97",.27);
    }
    c.restore();
    c.fillStyle="#516568";c.fillRect(p.x-3.3,p.y+.6,6.7,.65);
  }
  function joint(c,p,fixed){
    if(fixed)bearing(c,p);
    face(c,[{x:p.x-1.75,y:p.y-.93},{x:p.x+1.0,y:p.y-1.55},{x:p.x+1.7,y:p.y+.75},{x:p.x-.85,y:p.y+1.42}],"#445c63");
    line(c,{x:p.x-1.52,y:p.y-.94},{x:p.x+.96,y:p.y-1.44},"#b3bfab",.32);
    disk(c,p.x,p.y,.72,fixed?"#eac582":"#c3c8b5");
    disk(c,p.x+.08,p.y+.10,.35,"#64747a");
  }
  function drawTruck(c,car,tonnes){
    if(!truck.complete||!truck.naturalWidth)return;
    c.save();c.translate(car.x*scale,car.y*scale);c.rotate(car.angle);
    // The ballast bricks sit behind the sideboards. Each one represents two tonnes.
    for(let i=0;i<tonnes/2;i++){
      const x=-17.4+(i%3)*5.6,y=-4.8-Math.floor(i/3)*2.75;
      face(c,[{x,y},{x:x+4.7,y},{x:x+5.8,y:y-1.05},{x:x+1.1,y:y-1.05}],"#d6c398");
      c.fillStyle="#778a89";c.fillRect(x,y,4.8,2.75);
      face(c,[{x:x+4.8,y},{x:x+5.8,y:y-1.05},{x:x+5.8,y:y+1.75},{x:x+4.8,y:y+2.75}],"#516970");
      c.fillStyle="#d1a86c";c.fillRect(x+1.1,y,.48,2.75);
    }
    c.drawImage(truck,-19.5,-13.8,42,25);c.restore();
  }
  function fragments(c,sim){
    for(const p of sim.debris){
      const dx=Math.cos(p.angle)*p.half,dy=Math.sin(p.angle)*p.half;
      const a=point({x:p.x-dx,y:p.y-dy}),b=point({x:p.x+dx,y:p.y+dy});
      if(p.mat==="deck")deck(c,a,b);
      rail(c,a,b,p,paint[p.mat]);
      disk(c,a.x,a.y,.64,p.mat==="wood"?"#e4c09b":"#c2c9b7");
    }
  }
  function fractureMark(c,position){
    const p=point(position);
    for(const sign of [-1,1])for(const v of [-1,1]){
      const a={x:p.x+sign*2.8,y:p.y+v*2.8},b={x:p.x+sign*5.1,y:p.y+v*5.1};
      line(c,a,b,"#fff1ca",1.48);line(c,a,b,"#8e504e",.68);
    }
  }
  function waveCrests(c,w,t){
    const x=w.x*scale,y=w.y*scale,size=w.size*scale,phase=w.x*.043+w.t*.7;
    const energy=Math.min(1,.23+w.size/36),life=Math.max(0,1-t/(1.35+1.65*energy));
    if(!life)return;
    for(const delay of [0,.34]){
      const age=t-delay;
      if(age<=0)continue;
      const rx=size*.37+age*BridgeWater.waveSpeed*scale;
      const ry=size*.085+age*2.38,drift=age*1.3;
      // Short, uneven crests catch light in patches. Their phase stays attached
      // to the expanding front so highlights never jump between animation frames.
      for(let j=0;j<7;j++){
        const start=j*.898+Math.sin(j*2.36+phase)*.24+phase;
        const arc=.30+.29*(1+Math.sin(j*1.69+phase));
        const near=.64+.32*Math.sin(start+arc*.5);
        c.globalAlpha=Math.min(1,age*12)*life*life*near*energy*(delay?.42:.82);
        for(let i=0;i<2;i++){
          c.beginPath();
          for(let k=0;k<=8;k++){
            const a=start+arc*k/8,rough=1+.039*Math.sin(3*a+phase)+.026*Math.cos(5*a-phase);
            const px=x+drift+rx*rough*Math.cos(a);
            const py=y+ry*rough*Math.sin(a)+.17*Math.sin(7*a+phase)+(i?0:.46);
            if(k===0)c.moveTo(px,py);else c.lineTo(px,py);
          }
          c.lineWidth=i?.32+energy*.24:.59;
          c.strokeStyle=i?(j%3===1?"#d2e5d5":"#f5ebc9"):"#668d91";c.stroke();
        }
      }
    }
  }
  function ripples(c,sim){
    const {waves,drops}=sim.water;
    c.save();BridgeWater.clipSurface(c);c.lineCap="round";
    for(const w of waves)waveCrests(c,w,sim.time-w.t);
    c.restore();
    c.save();
    for(const w of waves){
      const t=sim.time-w.t,x=w.x*scale,y=w.y*scale,spread=w.size*scale;
      if(t<.51){
        const u=t/.51,r=spread*(.35+1.3*u),h=spread*Math.sin(u*Math.PI)*.93;
        c.globalAlpha=(1-u)*.88;c.fillStyle="#96c6c0";c.beginPath();c.moveTo(x-r,y);
        for(let k=0;k<=12;k++){
          const f=k/12,v=Math.abs(2*f-1),tip=k%2===0?.94:.4;
          c.lineTo(x-r+2*r*f,y-h*(.22+v*.89)*tip);
        }
        c.lineTo(x+r,y);c.quadraticCurveTo(x,y+spread*.18,x-r,y);c.fill();
      }
    }
    c.globalAlpha=.94;
    const colors=["#ffebba","#c5e1d6","#90bcbf","#e5ece0"];
    for(const p of drops){
      const x=p.x*scale,y=p.y*scale,r=p.r*scale;
      c.beginPath();c.ellipse(x,y,r*.68,r*(1+Math.min(.75,Math.abs(p.vy)/180)),
        -Math.atan2(p.vx,Math.max(40,Math.abs(p.vy))),0,Math.PI*2);
      c.fillStyle=colors[p.color];c.fill();
    }
    c.restore();
  }
  function frame(canvas,ui){
    const c=canvas.getContext("2d");
    c.setTransform(density,0,0,density,0,0);c.clearRect(0,0,width,height);
    c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
    const {sim,plan}=ui,nodes=sim?sim.nodes:plan.nodes,members=sim?sim.members:plan.members;
    const points=new Map(nodes.map(n=>[n.id,point(n)]));
    if(ui.grid && !sim){
      c.fillStyle="rgba(58,76,75,.5)";
      for(let x=96;x<=384;x+=8)for(let y=29;y<=157;y+=8)c.fillRect(x-.29,y-.29,.58,.58);
    }
    const visible=members.filter(m=>!m.broken);
    for(const m of visible){
      const a=back(points.get(m.a)),b=back(points.get(m.b));
      line(c,a,b,"#566a73",1.4);line(c,a,b,"#a3b2a7",.72);
    }
    const attached=new Set(visible.flatMap(m=>[m.a,m.b]));
    for(const n of nodes)if(attached.has(n.id)){
      const p=points.get(n.id);line(c,p,back(p),"#6b7777",.84);
    }
    for(const m of visible)if(m.mat==="deck")deck(c,points.get(m.a),points.get(m.b));
    if(sim)fragments(c,sim);
    for(const m of visible)rail(c,points.get(m.a),points.get(m.b),m,sim?heat[Math.min(100,Math.round(m.displayStress*100))]:paint[m.mat]);
    for(const n of nodes)joint(c,points.get(n.id),n.fixed);
    if(!sim && ui.hover){
      const p=point(ui.hover);
      if(ui.tool==="remove" && ui.hoverMember){
        const m=ui.hoverMember;line(c,points.get(m.a),points.get(m.b),"#cf7062",2);
      } else if(ui.pending){
        const a=point(ui.pending);
        c.setLineDash([2.2,1.8]);
        line(c,a,p,Math.hypot(a.x-p.x,a.y-p.y)<=BridgeDesign.spanLimit(ui.tool)*scale?"#fff0bd":"#bd645e",1);
        c.setLineDash([]);
      }
      c.strokeStyle="#435e62";c.lineWidth=.88;c.strokeRect(p.x-3,p.y-3,6,6);
    }
    drawTruck(c,sim?sim.car:{x:BridgeDesign.site.left-118,y:BridgeDesign.site.deck-22,angle:0},ui.tonnes);
    if(sim){
      if(sim.water.strikes){
        const surface=BridgeWater.level*scale;
        const depth=c.createLinearGradient(0,surface,0,height);
        depth.addColorStop(0,"rgba(127,177,174,.13)");depth.addColorStop(1,"rgba(103,157,160,.67)");
        c.save();BridgeWater.clipSurface(c);c.globalCompositeOperation="source-atop";c.fillStyle=depth;
        c.fillRect(0,surface,width,height-surface);c.restore();
      }
      ripples(c,sim);
      if(sim.breaks.length && sim.time-sim.breaks[0].t<1.25)fractureMark(c,sim.breaks[0]);
    } else if(ui.previous?.first){
      const m=members.find(m=>m.id===ui.previous.first.id);
      if(m){const a=points.get(m.a),b=points.get(m.b);fractureMark(c,{x:(a.x+b.x)/2/scale,y:(a.y+b.y)/2/scale});}
    }
  }
  return {frame};
})();
