const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const THREE = require('../vendor/three.min.js');
const LevelManager = require('../src/levels/LevelManager');
const Elevator = require('../src/campaign/ElevatorTransition');

function fakeCanvas(size, paint) {
  const ctx = new Proxy({}, {get(target,key){return target[key] ||= (()=>{});}});
  if(paint)paint(ctx,size);
  return {width:size,height:size,getContext:()=>ctx};
}
const levels = ['Bunker','Lab','Reactor','Surface','Archive','Uplink'].map(name=>require('../src/levels/'+name+'Level'));
test('real Three.js loads every sector and aligns boarding cabins with the approach direction',()=>{
  const previous=global.document;
  global.document={createElement:()=>fakeCanvas(256)};
  const scene=new THREE.Scene(),solids=[],boxes=[];
  const manager=new LevelManager({THREE,scene,solids,boxes});
  const material=new THREE.MeshStandardMaterial();
  material.userData.sector7Shared=true;
  const context={mat:()=>material,canvas:fakeCanvas,randomRange:(a,b)=>(a+b)/2,
    box(x,y,z,w,h,d,m,col,target){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
      mesh.position.set(x,y,z);target.add(mesh);target.userData.s7Solids.push(mesh);
      if(col){const b={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,y0:y-h/2,y1:y+h/2,topY:y+h/2};mesh.userData.collisionBox=b;target.userData.s7Boxes.push(b)}
      return mesh;
    }};
  const elevator=new Elevator({THREE,scene,camera:new THREE.PerspectiveCamera()});
  try{
    for(const definition of levels)manager.register(definition);
    for(const definition of levels){
      const level=manager.load(definition.id,context);
      const zone=level.exitZone,center=new THREE.Vector3((zone.x0+zone.x1)/2,level.playerSpawn.y,(zone.z0+zone.z1)/2);
      const group=elevator.showExitCabin(center,level.exitYaw);
      group.updateMatrixWorld(true);
      const front=group.localToWorld(new THREE.Vector3(0,1.7,-2.22));
      const rear=group.localToWorld(new THREE.Vector3(0,1.7,2.32));
      assert.ok(Math.abs(rear.z-level.playerSpawn.z)<Math.abs(front.z-level.playerSpawn.z),definition.id+' rear entrance must face sector');
      for(const x of [zone.x0,zone.x1])for(const z of [zone.z0,zone.z1]){
        const local=group.worldToLocal(new THREE.Vector3(x,center.y,z));
        assert.ok(Math.abs(local.x)<=1.34 && local.z>=-1.72-1e-8 && local.z<=1.78,definition.id+' boarding zone outside cabin');
      }
      if(level.elevatorEntryOffset){
        const gate=level.arrivalGate;
        assert.ok(gate?.userData.collisionBox,definition.id+' incoming shaft must be sealed');
        assert.equal(gate.visible,true);
        assert.ok(boxes.includes(gate.userData.collisionBox));
        manager.setArrivalGateOpen(true);
        assert.equal(gate.visible,false);
        assert.ok(!boxes.includes(gate.userData.collisionBox));
        assert.ok(!level.boxes.includes(gate.userData.collisionBox));
        manager.setArrivalGateOpen(false);
        manager.setArrivalGateOpen(false);
        assert.equal(gate.visible,true);
        assert.equal(boxes.filter(b=>b===gate.userData.collisionBox).length,1);
      }
      level.openExit?.();
      level.update?.(.05,1);
      assert.equal(scene.children.filter(child=>child===group).length,1);
    }
  }finally{elevator.dispose();manager.dispose();material.dispose();if(previous===undefined)delete global.document;else global.document=previous;}
  assert.equal(scene.children.length,0);
  assert.equal(solids.length,0);assert.equal(boxes.length,0);
});

test('real Three.js weapons hit through hidden geometry and use the current camera transform',()=>{
  const context={window:{}};
  vm.runInNewContext(fs.readFileSync('src/combat/WeaponSystem.js','utf8'),context);
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera();
  scene.add(camera);
  const weapon=new context.window.S7WeaponSystem({THREE,camera,sound(){}});
  const hidden=new THREE.Group();hidden.visible=false;
  const mesh=()=>new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial());
  const blocker=mesh();blocker.position.z=-2;hidden.add(blocker);
  const target=mesh();target.position.z=-5;scene.add(hidden,target);
  let hit;
  weapon.fire([hidden,target],[],()=>{},()=>{},h=>{hit=h.object},(a,b)=>(a+b)/2);
  assert.equal(hit,target);
  camera.rotation.y=Math.PI/2;
  const side=mesh();side.position.x=-5;scene.add(side);
  weapon.cooldown=0;hit=null;
  weapon.fire([target,side],[],()=>{},()=>{},h=>{hit=h.object},(a,b)=>(a+b)/2);
  assert.equal(hit,side);
});
