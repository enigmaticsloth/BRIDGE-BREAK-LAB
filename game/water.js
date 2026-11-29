"use strict";
globalThis.BridgeWater=(()=>{
  const level=370,bed=438,gravity=480;
  const waveSpeed=67;
  function start(){return {waves:[],drops:[],strikes:0};}
  function height(sim,x){
    let h=level;
    for(const w of sim.water.waves){
      const age=sim.time-w.t,front=Math.abs(x-w.x)-waveSpeed*age;
      if(Math.abs(front)>32)continue;
      h-=w.size*.26*Math.cos(front*.16)*Math.exp(-front*front/230-age*.99);
    }
    return h;
  }
  function splash(sim,x,y,speed,mass){
    // Incoming vertical momentum sets the displaced crest and the spray launch speed.
    const w=sim.water,size=Math.min(38,Math.max(4,Math.sqrt(mass)*speed*.044));
    const serial=++w.strikes;
    w.waves.push({x,y,t:sim.time,size});
    const n=Math.min(36,Math.round(size*.84)+5);
    for(let i=0;i<n;i++){
      const seed=((i*47+serial*31)%103)/103,side=i%2?1:-1;
      const rise=Math.min(210,(32+speed*.45)*(1-.58*seed)+size*.88);
      w.drops.push({x:x+side*size*seed*.36,y:y-.7,vx:side*(10+seed*(speed*.32+size*1.3)),vy:-rise,
        r:.68+(1-seed)*Math.min(2.8,size*.088),color:i%4});
    }
  }
  function immersion(sim,object,x,y,vy,mass,depth){
    const surface=height(sim,x);
    if(y<surface-2){object.inWater=false;return 0;}
    if(y<=surface)return 0;
    if(!object.inWater){
      object.inWater=true;
      if(vy>22 && (object.splashAt===undefined || sim.time-object.splashAt>.5)){
        splash(sim,x,surface,vy,mass);object.splashAt=sim.time;
      }
    }
    return Math.min(1,(y-surface)/depth);
  }
  function advance(sim,dt){
    const w=sim.water;
    for(const p of w.drops){
      p.vy+=gravity*dt;p.vx*=1-.46*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
    }
    w.drops=w.drops.filter(p=>p.vy<0 || p.y<level);
    while(w.waves.length && sim.time-w.waves[0].t>=3.1)w.waves.shift();
  }
  return {level,bed,waveSpeed,start,height,immersion,advance};
})();
