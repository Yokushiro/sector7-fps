const { chromium: pw }=require('playwright-core');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs');
(async()=>{
 const args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio','--allow-file-access-from-files','--disable-dev-shm-usage','--no-sandbox'];
 if(process.env.CHROME_ARGS)args.push(...JSON.parse(process.env.CHROME_ARGS));
 const browser=await pw.launch({...process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'},args,headless:true});
 try {
 const errors=[];
 const page=await browser.newPage({viewport:{width:640,height:360}});
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>1;let rnd=91287;Math.random=()=>{rnd=(Math.imul(rnd,1664525)+1013904223)>>>0;return rnd/4294967296};});
 await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href,{waitUntil:'load',timeout:60000});
 const info=await page.evaluate(()=>{
  const actualRender=comp.render.bind(comp);comp.render=()=>{};
  document.getElementById('s7-new').click();
  // Automated test controller, not bundled in the game. Accelerate the game's genuine frame loop.
  let sim=last, ticks=0, shots=0, prevAmmo=weapon.ammo, nav=null, lastPlan=-999, lastMission=currentMission.id;
  const report={missions:[],lifts:[],errors:[],healthColor:getComputedStyle($('hpf')).backgroundImage};
  const rc=new T.Raycaster();
  const stats=()=>({mission:currentMission.id,state,kills,GOAL,hp:P.hp,ammo:weapon.ammo,enemies:enemies.length,spawned,phase:elevatorTransition.phase,pos:P.pos.toArray(),ticks,shots,near:interactionSystem.findNearby(P.pos),report});
  function walkable(x,z){const bound=Number(LEVEL_BOUNDS.halfSize)-.45;if(Math.abs(x)>bound||Math.abs(z)>bound)return false;return !boxes.some(b=>!(Number.isFinite(b.y1)&&b.y1<=.08)&&Math.hypot(x-cl(x,b.x0,b.x1),z-cl(z,b.z0,b.z1))<.46)}
  function pathTo(x,z,radius=0){
   const step=.6,limit=Math.ceil(LEVEL_BOUNDS.halfSize/step),N=2*limit+1;
   let sx=Math.round(P.pos.x/step)+limit,sz=Math.round(P.pos.z/step)+limit;
   const start=sx+sz*N,total=N*N,parents=new Int32Array(total).fill(-2),q=new Int32Array(total);let head=0,tail=0,best=start,bestDist=Infinity;
   const safe=(a,b)=>a>=0&&b>=0&&a<N&&b<N&&walkable((a-limit)*step,(b-limit)*step);
   if(start<0||start>=total)return [];
   q[tail++]=start;parents[start]=-1;
   while(head<tail){
    const i=q[head++],a=i%N,b=(i/N)|0,X=(a-limit)*step,Z=(b-limit)*step,d=Math.hypot(X-x,Z-z);
    if(d<bestDist){bestDist=d;best=i;}
    if(d<=Math.max(radius,.45))break;
    for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const u=a+da,v=b+db,k=u+v*N;if(k<0||k>=total||parents[k]!==-2||!safe(u,v))continue;
     parents[k]=i;q[tail++]=k;
    }
   }
   const out=[];for(let i=best;parents[i]>=0;i=parents[i])out.push([(i%N-limit)*step,(((i/N)|0)-limit)*step]);
   return out.reverse();
  }
  function move(x,z,radius=0){
   if(Math.hypot(x-P.pos.x,z-P.pos.z)<=Math.max(radius,.2)){nav=null;return false;}
   if(!nav||Math.hypot(nav.x-x,nav.z-z)>1.2||ticks-lastPlan>30){nav={x,z,path:pathTo(x,z,radius),at:0};lastPlan=ticks;}
   while(nav.at<nav.path.length&&Math.hypot(nav.path[nav.at][0]-P.pos.x,nav.path[nav.at][1]-P.pos.z)<.26)nav.at++;
   let p=nav.path[nav.at];if(!p&&walkable(x,z))p=[x,z];
   if(!p)return false;
   P.yaw=Math.atan2(P.pos.x-p[0],P.pos.z-p[1]);P.pitch=0;keys.KeyW=1;keys.ShiftLeft=1;return true;
  }
  function visibleEnemy(){
   // Test actual render meshes against the center of the drone, using its current world transform.
   for(const e of [...enemies].sort((a,b)=>a.g.position.distanceTo(P.pos)-b.g.position.distanceTo(P.pos))){
    e.g.updateMatrixWorld(true);
    for(const obj of [e.visual.head,e.visual.body]){
     const target=obj.getWorldPosition(new T.Vector3()),d=target.clone().sub(P.pos),length=d.length();
     if(length>36)continue;
     rc.set(P.pos,d.normalize());rc.far=length+.6;
     const hit=rc.intersectObjects(solids.concat(e.g),true).find(h=>{for(let o=h.object;o;o=o.parent)if(o.visible===false||o.userData?.ignoreWeaponRaycast)return false;return true});
     if(hit?.object.userData.e===e)return {e,target};
    }
   }
   return null;
  }
  function input(){
   keys.KeyW=keys.KeyA=keys.KeyS=keys.KeyD=keys.ShiftLeft=0;mouse=false;
   if(state==='dialogue'){dialogueSystem.advance();return;}
   if(state==='menu'&&pauseMenu){$('s7-resume').click();return;}
   if(state!=='play')return;
   if(dialogueSystem.isActive()&&dialogueSystem.mode==='radio'&&(!elevatorTransition.isActive()||elevatorTransition.phase==='travel'))dialogueSystem.advance();
   if(elevatorTransition.isActive()){
    if(elevatorTransition.phase==='waiting'||elevatorTransition.phase==='open'){
     P.yaw=elevatorTransition.group.rotation.y;P.pitch=0;keys.KeyW=1;
    }
    return;
   }
   if(!combatCleared){
    if(weapon.ammo===0)weapon.reload();
    const seen=visibleEnemy();
    if(seen){const d=seen.target.clone().sub(P.pos);P.yaw=Math.atan2(-d.x,-d.z);P.pitch=Math.atan2(d.y,Math.hypot(d.x,d.z))-weapon.pitchKick;mouse=true;nav=null;}
    else if(enemies.length){const e=[...enemies].sort((a,b)=>a.g.position.distanceTo(P.pos)-b.g.position.distanceTo(P.pos))[0];move(e.g.position.x,e.g.position.z,2);}
    else if(weapon.ammo<20)weapon.reload();
    return;
   }
   if(!missionCleared){
    const item=activeLevel.interactables.find(i=>i.id===activeLevel.requiredInteractionId);
    if(item){if(Math.hypot(item.x-P.pos.x,item.z-P.pos.z)<2.2){useNearbyInteraction();nav=null;}else move(item.x,item.z,1.8);}
    return;
   }
   const z=activeLevel.exitZone;move((z.x0+z.x1)/2,(z.z0+z.z1)/2,0);
  }
  function batch(count){
   for(let j=0;j<count;j++){
    if(state==='over')break;
    const before=currentMission.id,phase=elevatorTransition.phase,oldKilled=kills,oldGoal=GOAL,oldHp=P.hp;
    input();sim+=50;loop(sim);ticks++;
    if(weapon.ammo<prevAmmo)shots+=prevAmmo-weapon.ammo;prevAmmo=weapon.ammo;
    if(phase!=='travel'&&elevatorTransition.phase==='travel'){report.missions.push({id:before,kills:oldKilled,goal:oldGoal,hp:oldHp});report.lifts.push({from:before,to:currentMission.id,hiddenDuringTravel:!activeLevel.root.visible,gateOpen:activeLevel.arrivalGate?.visible===false&&!boxes.includes(activeLevel.arrivalGate?.userData.collisionBox),arrived:false});nav=null;}
    if(elevatorTransition.phase==='travel'&&activeLevel.root.visible)report.errors.push('visible during ride '+currentMission.id);
    if(phase==='travel'&&elevatorTransition.phase==='waiting'){const l=report.lifts.at(-1);if(l){l.arrived=activeLevel.root.visible;l.landing=P.pos.toArray();}}
    if(phase==='exit-closing'&&!elevatorTransition.isActive()){const l=report.lifts.at(-1);if(l){l.exited=true;l.gateClosed=activeLevel.arrivalGate?.visible===true&&boxes.includes(activeLevel.arrivalGate?.userData.collisionBox);}nav=null;}
    if(currentMission.id!==lastMission){lastMission=currentMission.id;nav=null;}
    if(state==='over'&&$('ov').innerText.includes('КАМПАНИЯ ЗАВЕРШЕНА'))report.missions.push({id:currentMission.id,kills,goal:GOAL,hp:P.hp});
   }
   return stats();
  }
  window.qa={batch,stats,render:()=>{cam.position.copy(P.pos);cam.rotation.set(P.pitch+weapon.pitchKick,P.yaw,0);actualRender();}};
  return stats();
 });
 let s=info;
 for(let i=0;i<65&&s.state!=='over';i++){
   const previous=s.mission;
   s=await page.evaluate(()=>window.qa.batch(300));
   if(s.mission!==previous||s.state==='over'||i%10===0)console.log('STEP',JSON.stringify({i,mission:s.mission,kills:s.kills,goal:s.GOAL,hp:s.hp,ticks:s.ticks}));
 }
 assert.equal(s.state,'over','Campaign must reach the victory screen');
 assert.deepEqual(s.report.missions.map(m=>m.kills),[10,14,18,9,16,20]);
 assert.deepEqual(s.report.missions.map(m=>m.kills),s.report.missions.map(m=>m.goal));
 assert.equal(s.report.lifts.length,5);
 for(const l of s.report.lifts)for(const check of ['hiddenDuringTravel','gateOpen','arrived','exited','gateClosed'])assert.equal(l[check],true,l.from+' -> '+l.to+': '+check);
 assert.deepEqual(s.report.errors,[]);
 assert.match(s.report.healthColor,/gradient/);
 assert.equal(await page.evaluate(()=>$('ov').innerText.includes('КАМПАНИЯ ЗАВЕРШЕНА')),true);
 await page.evaluate(()=>qa.render());
 if(process.env.PLAYTHROUGH_SCREENSHOT){
   const cdp=await page.context().newCDPSession(page);
   const shot=await cdp.send('Page.captureScreenshot',{format:'png'});
   fs.writeFileSync(process.env.PLAYTHROUGH_SCREENSHOT,Buffer.from(shot.data,'base64'));
 }
 await page.reload({waitUntil:'load'});
 const saved=await page.evaluate(()=>new S7SaveSystem().load());
 assert.deepEqual(saved.campaign.completedMissions,s.report.missions.map(m=>m.id));
 assert.equal(saved.stats.totalKills,87);
 assert.equal(saved.stats.wins,6);
 assert.equal(saved.stats.losses,0);
 assert.deepEqual(errors,[]);
 console.log('PASS',JSON.stringify({missions:s.report.missions,lifts:s.report.lifts,ticks:s.ticks,shots:s.shots,saved}));
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
