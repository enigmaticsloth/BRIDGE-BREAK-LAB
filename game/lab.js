"use strict";
(() => {
  const D=BridgeDesign,P=BridgePhysics,{site}=D;
  const $=id=>document.getElementById(id),scene=$("scene");
  const tools=Array.from(document.querySelectorAll("[data-tool]"));
  const ui={plan:D.starter(),sim:null,tonnes:8,tool:"steel",pending:null,hover:null,hoverMember:null,previous:null,
    grid:true,paused:false,run:0,inspection:null,cleanRecord:0};
  const history=[];
  let accumulator=0,lastFrame=0,lastTelemetry=0,dirty=true;
  function say(text){$("hint").textContent=text;}
  function remember(){
    history.push(structuredClone(ui.plan));
    if(history.length>60)history.shift();
  }
  function editChanged(){
    ui.pending=null;ui.hoverMember=null;dirty=true;sync();
  }
  function select(tool){
    if(ui.sim)return;
    ui.tool=tool;editChanged();
    say(tool==="joint"?"Click the grid to place a joint. Choose Deck, Steel or Timber to connect two joints.":
      tool==="remove"?"Click a member to remove it. Removing a joint also removes its attached members.":
      D.materials[tool].name+" selected. Click two ends to connect or resurface a member. Esc cancels.");
  }
  function begin(){
    ui.sim=P.start(ui.plan,ui.tonnes);ui.run++;ui.paused=false;ui.pending=null;ui.hover=null;ui.inspection=null;
    accumulator=0;lastFrame=performance.now();lastTelemetry=0;
    say("Truck in motion. Warm colors indicate high stress. Press Space to pause.");sync();
  }
  function runOrPause(){
    if(!ui.sim || ui.sim.settled || ui.inspection){begin();return;}
    ui.paused=!ui.paused;accumulator=0;lastFrame=performance.now();sync();
  }
  function reset(){
    if(ui.sim){
      ui.previous={first:ui.sim.breaks[0]||null,peak:ui.sim.peak,deflection:ui.sim.deflection,result:ui.sim.result};
      ui.sim=null;ui.inspection=null;
      say(ui.previous.first ? "First fracture marked. Try a steel diagonal from the lower chord to the deck across this bay." :
        "Design restored. Change a member or increase the truck mass, then run again.");
    } else say("Workbench ready. Edit the bridge or run the test.");
    ui.paused=false;accumulator=0;editChanged();
  }
  function changeLoad(delta){
    if(ui.sim)return;
    ui.tonnes=Math.max(2,Math.min(16,ui.tonnes+delta));
    say("Next test load: "+ui.tonnes+" tonnes.");dirty=true;sync();
  }
  function loadPlan(factory){
    if(ui.sim)return;
    remember();ui.plan=factory();ui.previous=null;ui.hover=null;editChanged();
    say(factory===D.empty?"Lay deck panels from the gold bearing. Add steel or timber diagonals to form triangles.":"Preset restored. Press Space to run, or edit the bridge first.");
  }
  function undo(){
    if(ui.sim || !history.length)return;
    ui.plan=history.pop();editChanged();say("Last construction edit undone.");
  }
  function setEvent(code,title,detail,win=false){
    $("event").classList.toggle("pass",win);
    for(const [id,value] of [["eventCode",code],["eventTitle",title],["eventDetail",detail]]){
      if($(id).textContent!==value)$(id).textContent=value;
    }
  }
  function inspectFirstBreak(){
    if(!ui.sim?.result || !ui.sim.breaks.length)return;
    if(ui.inspection)ui.inspection=null;
    else {
      const snapshot=P.start(ui.plan,ui.tonnes);
      const time=ui.sim.breaks[0].t+.09;
      while(snapshot.time<time)P.step(snapshot);
      ui.inspection=snapshot;
    }
    dirty=true;sync();
  }
  function sync(){
    BridgeWeather.setPaused(ui.paused || !!ui.inspection);
    const s=ui.sim,first=s?s.breaks[0]:ui.previous?.first,done=s?.result;
    const phase=ui.inspection?"FRACTURE INSPECTION":ui.paused?"PAUSED":done==="pass"?"CROSSED":done==="fail"?"FAILED":s?"TEST IN PROGRESS":"WORKBENCH";
    $("phase").textContent=phase;
    $("lamp").style.background=done==="fail"?"#c88886":s && !done?"#ceaf82":"#89a58d";
    $("runNumber").textContent="RUN "+String(ui.run).padStart(2,"0");
    $("clock").textContent=(ui.inspection?.time ?? (s?(s.result?s.finishedAt:s.time):0)).toFixed(2).padStart(5,"0")+" s";
    const action=s?.settled || ui.inspection?"↻ Test again":ui.paused?"▶ Resume":s?"Ⅱ Pause":"▶ Run test";
    if($("run").firstChild.textContent!==action+" ")$("run").firstChild.textContent=action+" ";
    const record=ui.inspection||s||ui.previous;
    $("stress").textContent=record?Math.round(record.peak*100)+" %":"—";
    $("sag").textContent=record?(record.deflection/40).toFixed(2)+" m":"—";
    $("fracture").textContent=first?D.label(first.id)+" / "+first.t.toFixed(2)+" s":s?"None recorded":ui.previous?"No fracture":"Awaiting test";
    if(done==="pass" && !s.breaks.length)ui.cleanRecord=Math.max(ui.cleanRecord,ui.tonnes);
    $("best").textContent="CLEAN RECORD "+(ui.cleanRecord?ui.cleanRecord+" t":"—");
    $("review").disabled=!(done && first);$("review").textContent=ui.inspection?"Back to result":"Inspect first break";
    if(ui.inspection)setEvent("TEST STATUS",D.label(first.id)+" fractured",D.materials[first.mat].name+" · "+Math.round(first.ratio*100)+"% of rated load");
    else if(done==="pass")setEvent("TEST STATUS","Crossing cleared",ui.tonnes+" t  /  "+s.breaks.length+" broken",true);
    else if(done==="fail")setEvent("TEST STATUS",s.lostInRiver?"Truck lost":"Truck stalled","R · Restore blueprint");
    else if(first && s)setEvent("TEST STATUS",D.label(first.id)+" fractured",D.materials[first.mat].name+" / "+first.t.toFixed(2)+" s");
    else if(s?.tracked)setEvent("TEST STATUS",D.label(s.tracked.id)+" under load",Math.round(s.tracked.displayStress*100)+"% · "+(s.tracked.compression?"compression":"tension"));
    else if(ui.paused)setEvent("TEST STATUS","Paused","Space · Resume");
    else if(s)setEvent("TEST STATUS","Truck in motion",ui.tonnes+" t / 18.0 m span");
    else setEvent("TEST STATUS","Workbench ready",ui.tonnes+" t / 18.0 m span");
    for(const button of tools){button.disabled=!!s;button.setAttribute("aria-pressed",String(button.dataset.tool===ui.tool));}
    $("load").textContent=ui.tonnes+" t";$("heavier").disabled=!!s || ui.tonnes===16;$("lighter").disabled=!!s || ui.tonnes===2;
    $("starter").disabled=$("blank").disabled=!!s;$("undo").disabled=!!s || !history.length;
    $("counts").textContent=ui.plan.nodes.length+" joints  /  "+ui.plan.members.length+" members";
    scene.dataset.state=ui.paused?"paused":done || (s?"running":"build");
    scene.dataset.breaks=String(s?s.breaks.length:0);
    scene.dataset.settled=String(!!s?.settled);
    scene.dataset.spray=String(s?.water.drops.length||0);
    scene.dataset.truckImpact=String(s?.car.splashAt!==undefined && s.time-s.car.splashAt>=.13);
  }
  function aim(ev){
    const raw=D.toScreen(scene,ev),p=D.snap(ui.plan,raw);
    ui.hover=p;ui.hoverMember=D.nearestBeam(ui.plan,raw);dirty=true;
    return {raw,p};
  }
  function place(ev){
    scene.focus({preventScroll:true});
    if(ev.button!==0 || ui.sim)return;
    const {raw,p}=aim(ev);
    if(ui.tool==="remove"){
      const n=D.nearestNode(ui.plan,raw,8);
      if(n?.fixed){say("The gold bearings are anchored in bedrock.");return;}
      const m=ui.hoverMember;
      if(!n&&!m)return;
      remember();
      if(n){ui.plan.nodes=ui.plan.nodes.filter(v=>v!==n);ui.plan.members=ui.plan.members.filter(v=>v.a!==n.id && v.b!==n.id);}
      else ui.plan.members=ui.plan.members.filter(v=>v!==m);
      editChanged();say(n?"Joint and attached members removed.":D.label(m.id)+" removed.");return;
    }
    if(p.x<site.left || p.x>site.right || p.y<52 || p.y>392){say("Build on the grid between the two bearings.");return;}
    if(ui.tool==="joint"){
      if(p.id){say("A joint already occupies that point.");return;}
      if(ui.plan.nodes.length>=120){say("Joint limit reached (120).");return;}
      remember();D.joint(ui.plan,p.x,p.y);editChanged();say("Joint placed. Select a material and connect two ends.");return;
    }
    if(!ui.pending){ui.pending=p;dirty=true;say("First end selected. Click the other end, or press Esc to cancel.");return;}
    const a=ui.pending;
    if(a.x===p.x && a.y===p.y){ui.pending=null;dirty=true;say("First end cleared.");return;}
    if(Math.hypot(a.x-p.x,a.y-p.y)>D.spanLimit(ui.tool)){
      say(D.materials[ui.tool].name+" spans up to "+D.spanLimit(ui.tool)/40+" m. Choose a closer joint.");return;
    }
    const m=ui.plan.members.find(m=>(m.a===a.id && m.b===p.id)||(m.b===a.id && m.a===p.id));
    if(m){
      if(m.mat===ui.tool){editChanged();say("This member already uses the selected material.");return;}
      remember();m.mat=ui.tool;editChanged();say(D.label(m.id)+" changed to "+D.materials[ui.tool].name+".");return;
    }
    if(ui.plan.nodes.length+Number(!a.id)+Number(!p.id)>120 || ui.plan.members.length>=240){say("Build limit reached. Remove an unused part to continue.");return;}
    remember();
    const added=D.beam(ui.plan,D.joint(ui.plan,a.x,a.y),D.joint(ui.plan,p.x,p.y),ui.tool);
    editChanged();say(D.label(added.id)+" fitted. Keep building or press Space to test.");
  }
  tools.forEach(b=>b.addEventListener("click",()=>select(b.dataset.tool)));
  $("run").onclick=runOrPause;$("reset").onclick=reset;$("undo").onclick=undo;
  $("review").onclick=inspectFirstBreak;
  $("heavier").onclick=()=>changeLoad(2);$("lighter").onclick=()=>changeLoad(-2);
  $("blank").onclick=()=>loadPlan(D.empty);$("starter").onclick=()=>loadPlan(D.starter);
  $("grid").onchange=()=>{ui.grid=$("grid").checked;dirty=true;};
  scene.addEventListener("pointermove",ev=>{if(!ui.sim)aim(ev);});
  scene.addEventListener("pointerleave",()=>{ui.hover=null;ui.hoverMember=null;dirty=true;});
  scene.addEventListener("pointerdown",place);
  document.addEventListener("keydown",ev=>{
    if(ev.metaKey || ev.ctrlKey || ev.altKey || ev.repeat)return;
    if(ev.code==="Space"){ev.preventDefault();runOrPause();return;}
    const key=ev.key.toLowerCase();
    if(key==="r")reset();
    else if(key==="z")undo();
    else if(key==="escape"){ui.pending=null;dirty=true;say("Selection cleared.");}
    else if(/^[1-5]$/.test(key))select(tools[Number(key)-1].dataset.tool);
  });
  function frame(now){
    const s=ui.sim,active=s && !ui.paused && !s.settled && !ui.inspection;
    if(active){
      const speed=$("slow").checked?.3:1;
      accumulator+=Math.min(.08,Math.max(0,(now-lastFrame)/1000))*speed;
      while(accumulator>=P.dt){P.step(s);accumulator-=P.dt;}
      dirty=true;
      if(now-lastTelemetry>95 || s.settled || (s.result && scene.dataset.state!==s.result)){sync();lastTelemetry=now;}
    }
    if(dirty){BridgeView.frame(scene,ui.inspection?{...ui,sim:ui.inspection}:ui);dirty=false;}
    lastFrame=now;requestAnimationFrame(frame);
  }
  new ResizeObserver(()=>{dirty=true;}).observe(scene);
  $("truckSprite").addEventListener("load",()=>{dirty=true;});
  document.addEventListener("visibilitychange",()=>{lastFrame=performance.now();accumulator=0;});
  say("Press Space to test the preset. Reset with R, brace the first fracture and try again.");
  sync();requestAnimationFrame(frame);
})();
