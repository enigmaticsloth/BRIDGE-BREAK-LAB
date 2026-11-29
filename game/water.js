"use strict";
globalThis.BridgeWater=(()=>{
  const level=370,bed=438,gravity=480;
  const waveSpeed=67;
  // Shoreline in the painting's 480 × 180 composition. The near reeds obscure
  // the left margin. Two separate dry islands interrupt the distant channel.
  const shoreline=[
    [103,129],[109,128],[124,127],[133,123],[155,121],[166,120],[183,117],[200,116],
    [214,113],[229,112],[235,108],[250,105],[263,105],[278,103],[302,102],[320,101],
    [337,100],[350,98],[365,97],[366,98],[348,101],[332,103],[315,105],[308,107],
    [323,109],[347,109],[357,112],[371,112],[371,129],[369,136],[368,142],[364,148],
    [359,151],[355,159],[353,168],[349,173],[348,180],[142,180],[140,172],[137,167],
    [137,161],[133,158],[132,154],[129,154],[128,148],[124,146],[120,145],[116,141],
    [113,141],[110,139],[105,140]
  ];
  const islands=[
    [[213,124],[223,123],[229,122],[231,119],[235,117],[238,112],[243,113],[247,110],
     [251,111],[254,105],[259,105],[263,108],[269,106],[277,110],[282,114],[291,116],
     [303,115],[315,115],[318,117],[327,117],[332,120],[326,124],[314,126],[294,126],
     [285,125],[276,126],[264,125],[250,124],[242,124],[233,125],[223,125]],
    [[324,107],[335,106],[344,104],[356,102],[366,101],[370,102],[371,109],[355,111],[342,109]]
  ];
  let surfacePath,outerBank;
  function clipSurface(c){
    if(!surfacePath){
      surfacePath=new Path2D();
      for(const outline of [shoreline,...islands]){
        surfacePath.moveTo(...outline[0]);
        for(let i=1;i<outline.length;i++)surfacePath.lineTo(...outline[i]);
        surfacePath.closePath();
        if(outline===shoreline)outerBank=new Path2D(surfacePath);
      }
    }
    c.clip(outerBank);c.clip(surfacePath,"evenodd");
  }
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
  return {level,bed,waveSpeed,start,height,immersion,advance,clipSurface};
})();
