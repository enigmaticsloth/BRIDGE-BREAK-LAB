/* All dimensions on the drawing are in survey pixels. 40 px represents one metre. */
"use strict";
globalThis.BridgeDesign = (() => {
  const site = { width:1200, height:450, left:240, right:960, deck:212, grid:20, depthX:32, depthY:-21 };
  const materials = {
    deck:  { name:"Deck",   mass:0.009, axial:850000, capacity:31000, color:"#335f77" },
    steel: { name:"Steel",  mass:0.006, axial:1150000, capacity:39000, color:"#477d91" },
    wood:  { name:"Timber", mass:0.003, axial:460000, capacity:24500, color:"#9a6c42" }
  };
  function empty() {
    return { nodes:[{id:1,x:site.left,y:site.deck,fixed:true},{id:2,x:site.right,y:site.deck,fixed:true}],
      members:[], nextNode:3, nextMember:1 };
  }
  function joint(plan,x,y) {
    const n=plan.nodes.find(p=>p.x===x && p.y===y);
    if(n) return n;
    if(plan.nodes.length>=120) return null;
    const added={id:plan.nextNode++,x,y,fixed:false};
    plan.nodes.push(added);
    return added;
  }
  function beam(plan,a,b,mat) {
    if(!a || !b || a.id===b.id || plan.members.length>=240) return null;
    if(Math.hypot(a.x-b.x,a.y-b.y)>spanLimit(mat)) return null;
    if(plan.members.some(m=>(m.a===a.id && m.b===b.id)||(m.a===b.id && m.b===a.id))) return null;
    const m={id:plan.nextMember++,a:a.id,b:b.id,mat};
    plan.members.push(m);
    return m;
  }
  function spanLimit(mat){return mat==="deck"?140:240;}
  function starter() {
    const plan=empty();
    const top=Array.from({length:7},(_,i)=>joint(plan,site.left+120*i,site.deck));
    const bottom=Array.from({length:6},(_,i)=>joint(plan,site.left+60+120*i,site.deck+80));
    for(let i=0;i<6;i++){
      beam(plan,top[i],top[i+1],"deck");
      beam(plan,top[i],bottom[i],"steel");
      beam(plan,bottom[i],top[i+1],"steel");
      if(i) beam(plan,bottom[i-1],bottom[i],i===3 ? "wood" : "steel");
    }
    return plan;
  }
  function toScreen(canvas,ev) {
    const b=canvas.getBoundingClientRect();
    return {x:(ev.clientX-b.left)/b.width*site.width,y:(ev.clientY-b.top)/b.height*site.height};
  }
  function nearestNode(plan,p,radius=14) {
    let near=null,dist=radius;
    for(const n of plan.nodes){
      const d=Math.hypot(n.x-p.x,n.y-p.y);
      if(d<=dist){near=n;dist=d;}
    }
    return near;
  }
  function nearestBeam(plan,p) {
    const nodes=new Map(plan.nodes.map(n=>[n.id,n]));
    let best=null,dist=10;
    for(const m of plan.members){
      const a=nodes.get(m.a),b=nodes.get(m.b);
      const dx=b.x-a.x,dy=b.y-a.y;
      const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
      const d=Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y);
      if(d<dist){best=m;dist=d;}
    }
    return best;
  }
  function snap(plan,p) {
    const near=nearestNode(plan,p);
    if(near) return near;
    return {x:Math.round(p.x/site.grid)*site.grid,y:site.deck+Math.round((p.y-site.deck)/site.grid)*site.grid};
  }
  function label(id){ return "B"+String(id).padStart(2,"0"); }
  return {site,materials,empty,joint,beam,spanLimit,starter,toScreen,nearestNode,nearestBeam,snap,label};
})();
