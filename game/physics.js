"use strict";
globalThis.BridgePhysics = (() => {
  const {site,materials}=BridgeDesign;
  const dt=1/360,gravity=480,radius=11,axle=24,wheelY=11;
  const water=BridgeWater,riverbed=water.bed;
  function start(plan,tonnes) {
    const nodes=plan.nodes.map(p=>({...p,x0:p.x,y0:p.y,vx:0,vy:0,mass:0.25,fx:0,fy:0}));
    const byId=new Map(nodes.map(n=>[n.id,n]));
    const members=plan.members.map(m=>{
      const u=byId.get(m.a),v=byId.get(m.b);
      const rest=Math.hypot(u.x-v.x,u.y-v.y),material=materials[m.mat];
      u.mass+=rest*material.mass/2;
      v.mass+=rest*material.mass/2;
      return {...m,u,v,rest,ratio:0,displayStress:0,hotFor:0,peak:0,exposure:0,broken:false};
    });
    const mass=tonnes*2.7;
    return {nodes,members,tonnes,time:0,peak:0,deflection:0,breaks:[],debris:[],tracked:null,result:null,finishedAt:0,
      stillFor:0,settled:false,lostInRiver:false,water:water.start(),
      car:{x:site.left-118,y:site.deck-wheelY-radius,vx:68,vy:0,angle:0,omega:0,mass,inertia:mass*540,spin:0},
      roads:members.filter(m=>m.mat==="deck")};
  }
  function stress(m) {
    if(m.broken) return;
    const {u,v}=m,dx=v.x-u.x,dy=v.y-u.y,len=Math.max(0.01,Math.hypot(dx,dy));
    const nx=dx/len,ny=dy/len,mat=materials[m.mat];
    const elastic=mat.axial*(len-m.rest)/m.rest;
    m.compression=elastic<0;
    const damping=0.32*Math.sqrt(mat.axial/m.rest*Math.min(u.mass,v.mass));
    const force=elastic+damping*((v.vx-u.vx)*nx+(v.vy-u.vy)*ny);
    m.ratio=Math.abs(elastic)/(mat.capacity*(elastic<0 ? 0.85 : 1));
    m.displayStress+=(m.ratio-m.displayStress)*.037;
    m.hotFor=m.displayStress>.76 ? m.hotFor+dt : 0;
    m.peak=Math.max(m.peak,m.ratio);
    m.exposure=m.ratio>1 ? m.exposure+dt : Math.max(0,m.exposure-2*dt);
    u.fx+=force*nx;u.fy+=force*ny;
    v.fx-=force*nx;v.fy-=force*ny;
  }
  function wheel(sim,side,body) {
    const car=sim.car,c=Math.cos(car.angle),s=Math.sin(car.angle);
    const rx=side*axle*c-wheelY*s,ry=side*axle*s+wheelY*c;
    const x=car.x+rx,y=car.y+ry;
    let hit=null;
    function surface(ax,ay,bx,by,m,farBank=false){
      const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
      if(len<1) return;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(len*len)));
      const px=ax+t*dx,py=ay+t*dy,dist=Math.hypot(x-px,y-py);
      if(dist>=radius || (hit && dist>=hit.dist)) return;
      const nx=(x-px)/(dist||1),ny=(y-py)/(dist||1);
      if(ny>0.2) return;
      hit={nx,ny,t,m,dist,farBank};
    }
    surface(-400,site.deck,site.left,site.deck,null);
    surface(site.right,site.deck,1500,site.deck,null,true);
    for(const m of sim.roads) if(!m.broken) surface(m.u.x,m.u.y,m.v.x,m.v.y,m);
    if(!hit) return false;
    const {m,t,nx,ny}=hit;
    const svx=m ? (1-t)*m.u.vx+t*m.v.vx : 0;
    const svy=m ? (1-t)*m.u.vy+t*m.v.vy : 0;
    const vx=car.vx-car.omega*ry-svx,vy=car.vy+car.omega*rx-svy;
    const normal=Math.max(0,(radius-hit.dist)*car.mass*220-(vx*nx+vy*ny)*car.mass*8);
    const tangentSpeed=-ny*vx+nx*vy;
    const target=sim.result ? 0 : 68;
    const traction=Math.max(-normal*0.8,Math.min(normal*0.8,(target-tangentSpeed)*car.mass*2.8));
    const fx=nx*normal-ny*traction,fy=ny*normal+nx*traction;
    body.fx+=fx;body.fy+=fy;body.torque+=rx*fy-ry*fx;
    if(m){
      m.u.fx-=fx*(1-t);m.u.fy-=fy*(1-t);
      m.v.fx-=fx*t;m.v.fy-=fy*t;
    }
    return hit.farBank && normal>0;
  }
  // Each broken half inherits its end's velocity. An impulse at the lower tip
  // lets it tumble, skid and finally lie flat on the streambed.
  function fracture(sim,m){
    const {u,v}=m,dx=v.x-u.x,dy=v.y-u.y;
    const mid={x:(u.x+v.x)/2,y:(u.y+v.y)/2,vx:(u.vx+v.vx)/2,vy:(u.vy+v.vy)/2};
    sim.breaks.push({id:m.id,mat:m.mat,t:sim.time,x:mid.x,y:mid.y,ratio:m.ratio});
    for(const end of [u,v]){
      const x=end.x-mid.x,y=end.y-mid.y;
      const half=Math.hypot(dx,dy)/4;
      sim.debris.push({mat:m.mat,x:(end.x+mid.x)/2,y:(end.y+mid.y)/2,
        vx:(end.vx+mid.vx)/2,vy:(end.vy+mid.vy)/2,half,
        angle:Math.atan2(y,x),omega:(x*(end.vy-mid.vy)-y*(end.vx-mid.vx))/Math.max(1,4*half*half),
        floor:riverbed-1-(m.id%4)*1.1,asleep:false});
    }
  }
  function drop(sim,piece){
    if(piece.asleep)return;
    const lowest=piece.y+Math.abs(Math.sin(piece.angle))*piece.half;
    const depth=water.immersion(sim,piece,piece.x,lowest,piece.vy,piece.half*(piece.mat==="wood"?.055:.13),10);
    const buoyancy=piece.mat==="wood"?.68:.27;
    piece.vx*=1-depth*1.2*dt;piece.omega*=1-depth*1.1*dt;
    piece.vy+=(gravity*(1-depth*buoyancy)-depth*piece.vy*2.2)*dt;
    piece.x+=piece.vx*dt;piece.y+=piece.vy*dt;piece.angle+=piece.omega*dt;
    const sy=Math.sin(piece.angle),cx=Math.cos(piece.angle);
    const penetration=piece.y+Math.abs(sy)*piece.half-piece.floor;
    if(penetration<0)return;
    piece.y-=penetration;
    const arm=(sy<0?-1:1)*cx*piece.half;
    const inertia=piece.half*piece.half/3;
    const impact=Math.max(0,piece.vy+arm*piece.omega)/(1+arm*arm/inertia);
    piece.vy-=impact;piece.omega-=arm*impact/inertia;
    piece.vx*=.981;piece.omega*=.992;
    if(Math.abs(sy)*piece.half<.65 && Math.abs(piece.vy)<8 && Math.abs(piece.omega)*piece.half<8 && Math.abs(piece.vx)<1){
      piece.angle=cx>=0?0:Math.PI;piece.y=piece.floor;piece.vx=piece.vy=piece.omega=0;piece.asleep=true;
    }
  }
  function step(sim) {
    if(sim.settled)return;
    sim.time+=dt;
    const car=sim.car;
    let tracked=sim.tracked;
    if(tracked && (tracked.broken || tracked.displayStress<.64))tracked=null;
    const drag=sim.result?Math.min(11,3.6+(sim.time-sim.finishedAt)*.85):.8;
    for(const p of sim.nodes){
      const wet=water.immersion(sim,p,p.x,p.y,p.vy,p.mass,12);
      const resistance=drag+wet*1.75;
      p.fx=-p.vx*p.mass*resistance;p.fy=(gravity*(1-.22*wet)-p.vy*resistance)*p.mass;
    }
    for(const m of sim.members){
      stress(m);
      if(!m.broken && m.hotFor>.12 && (!tracked || m.displayStress>tracked.displayStress+.08))tracked=m;
      sim.peak=Math.max(sim.peak,m.peak);
      if(!m.broken && m.exposure>=0.055){
        m.broken=true;
        fracture(sim,m);
      }
    }
    sim.tracked=tracked;
    const bottom=car.y+Math.abs(Math.cos(car.angle))*(radius+wheelY)+Math.abs(Math.sin(car.angle))*axle;
    const immersed=water.immersion(sim,car,car.x,bottom,car.vy,car.mass,27);
    const body={fx:-car.mass*car.vx*immersed*1.7,fy:car.mass*(gravity*(1-.37*immersed)-car.vy*immersed*2.4),
      torque:-car.omega*car.inertia*(.7+immersed*1.8)};
    const rearOnBank=wheel(sim,-1,body);
    const frontOnBank=wheel(sim,1,body);
    for(const p of sim.nodes){
      if(p.fixed) continue;
      p.vx+=p.fx/p.mass*dt;p.vy+=p.fy/p.mass*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;
      if(p.y>riverbed){p.y=riverbed;p.vy=Math.min(0,p.vy)*.12;p.vx*=.978;}
    }
    for(const r of sim.roads){
      if(!r.broken) sim.deflection=Math.max(sim.deflection,r.u.y-r.u.y0,r.v.y-r.v.y0);
    }
    car.vx+=body.fx/car.mass*dt;car.vy+=body.fy/car.mass*dt;
    car.omega+=body.torque/car.inertia*dt;
    car.x+=car.vx*dt;car.y+=car.vy*dt;car.angle+=car.omega*dt;car.spin+=car.vx*dt/radius;
    const crossed=rearOnBank && frontOnBank && car.x-axle>site.right+28;
    const submerged=immersed>.52;
    if(!sim.result && (crossed || submerged || sim.time>35)){
      sim.result=crossed ? "pass" : "fail";
      sim.finishedAt=sim.time;
    }
    if(submerged)sim.lostInRiver=true;
    if(sim.lostInRiver && car.y>=riverbed-8){
      car.y=riverbed-8;car.vy=0;car.vx*=.975;car.omega*=.978;
    }
    for(const p of sim.debris)drop(sim,p);
    water.advance(sim,dt);
    if(sim.result){
      const motionless=sim.debris.every(p=>p.asleep) && sim.nodes.every(p=>Math.hypot(p.vx,p.vy)<.7)
        && Math.hypot(car.vx,car.vy,car.omega*axle)<.7;
      sim.stillFor=motionless?sim.stillFor+dt:0;
      // A tyre wedged against a submerged deck can vibrate below one display pixel.
      // Measure the whole rest envelope as well as speed so these contacts can sleep.
      if(!sim.restPose)sim.restPose={t:sim.time,angle:car.angle,points:[...sim.nodes,car].map(p=>[p.x,p.y])};
      const pose=sim.restPose,holds=[...sim.nodes,car].every((p,i)=>
        Math.abs(p.x-pose.points[i][0])<.38 && Math.abs(p.y-pose.points[i][1])<.38)
        && Math.abs(car.angle-pose.angle)*axle<.38;
      if(!holds)sim.restPose=null;
      sim.settled=(sim.stillFor>.45 || holds && sim.time-pose.t>1 && sim.debris.every(p=>p.asleep))
        && !sim.water.waves.length && !sim.water.drops.length;
    }
  }
  return {dt,start,step,axle,wheelY,radius};
})();
