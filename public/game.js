import * as THREE from "three";
const socket=io();
const $=s=>document.querySelector(s);
const lobby=$("#lobby"),status=$("#status"),hud=$("#hud"),controls=$("#controls");
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9eaa9d);scene.fog=new THREE.Fog(0x9eaa9d,35,95);
const camera=new THREE.PerspectiveCamera(66,innerWidth/innerHeight,.1,150);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;document.body.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe5eee3,0x54584a,1.7));
const sun=new THREE.DirectionalLight(0xffe6c2,2.1);sun.position.set(-18,28,13);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
const mat=(c,r=.85,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const concrete=mat(0x777b72),dark=mat(0x343a35),sand=mat(0x77735d),metal=mat(0x414945,.45,.7),green=mat(0x394d3d),skin=mat(0xa98262);
function box(x,y,z,sx,sy,sz,material){const o=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}
const floor=box(0,-.25,0,70,.5,70,mat(0x777a68));floor.receiveShadow=true;
const groundGrid=new THREE.GridHelper(70,35,0x8d927f,0x777d6d);groundGrid.position.y=.012;scene.add(groundGrid);
// Outer perimeter and military-base structures
box(0,1,-17,35,2,1,concrete);box(0,1,17,35,2,1,concrete);box(-17,1,0,1,2,35,concrete);box(17,1,0,1,2,35,concrete);
function building(x,z,w,d,h=3){box(x,h/2,z,w,h,d,concrete);box(x,h+.08,z,w+.3,.16,d+.3,dark);for(let i=-w/2+1;i<w/2;i+=2)box(x+i,1.8,z-d/2-.03,.75,.7,.08,dark)}
building(-9,-10,9,7,3.5);building(9,10,10,7,3.5);building(0,-14,8,3,3);
function hangar(x,z){building(x,z,8,7,4);const roof=box(x,4.2,z,8.8,.35,7.8,metal);roof.rotation.z=.12;box(x,1.2,z-3.56,4,2.4,.15,dark)}
hangar(-8,8);hangar(9,-7);
function tower(x,z){box(x,2,z,2.5,4,2.5,dark);box(x,4.2,z,4, .4,4,metal);box(x,5.6,z,3.2,2.4,3.2,green);box(x,7,z,3.6,.3,3.6,metal);for(let a=0;a<4;a++){let rail=box(x,6.1,z-1.6+a*1.05,3,.12,.12,metal)}}
tower(-14,-14);tower(14,14);
for(let i=0;i<8;i++){const x=(i%4)*8-12,z=(i<4?-2:3);const b=box(x,.65,z,2.5,1.3,1.1,sand);b.rotation.y=(i%2)*.2}
for(let i=0;i<12;i++){const x=Math.sin(i*4.1)*15,z=Math.cos(i*2.3)*14;const t=new THREE.Group();const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,1.2,7),mat(0x514332));trunk.position.y=.6;t.add(trunk);const crown=new THREE.Mesh(new THREE.ConeGeometry(.8,2.2,7),mat(0x344b36));crown.position.y=2;t.add(crown);t.position.set(x,0,z);scene.add(t)}
// Ambient details: runway markings and crates
for(let i=-3;i<=3;i++){box(i*3,.015,0,.12,.02,1.3,mat(0xc2bfa8))}
for(const [x,z] of [[-5,3],[5,-3],[-12,2],[12,-2]]){box(x,.65,z,1.3,1.3,1.3,sand);for(let y=.25;y<1.3;y+=.4)box(x,y,z+.67,1.2,.06,.04,dark)}
function makeSoldier(color){
 const g=new THREE.Group(),uniform=mat(color),vest=mat(0x333a34),boot=mat(0x242925),helmet=mat(0x39483d);
 const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.72,4,8),uniform);torso.position.y=1.18;torso.castShadow=true;g.add(torso);
 const plate=new THREE.Mesh(new THREE.BoxGeometry(.62,.58,.22),vest);plate.position.set(0,1.25,-.22);g.add(plate);
 const head=new THREE.Mesh(new THREE.SphereGeometry(.22,12,10),skin);head.position.y=1.85;g.add(head);
 const hat=new THREE.Mesh(new THREE.SphereGeometry(.25,12,8,0,Math.PI*2,0,Math.PI/2),helmet);hat.position.y=1.98;g.add(hat);
 for(const side of [-1,1]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.12,.56,3,6),uniform);leg.position.set(side*.18,.48,0);g.add(leg);const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.52,3,6),uniform);arm.position.set(side*.4,1.25,-.05);arm.rotation.z=side*-.3;g.add(arm)}
 const gun=new THREE.Group();const barrel=new THREE.Mesh(new THREE.BoxGeometry(.13,.13,.85),metal);barrel.position.z=-.45;gun.add(barrel);const stock=new THREE.Mesh(new THREE.BoxGeometry(.2,.18,.35),dark);stock.position.z=.12;gun.add(stock);gun.position.set(.34,1.25,-.28);g.add(gun);g.userData.gun=gun;scene.add(g);return g;
}
let myId=null,myPlayer=null,opponent=null,opponentId=null,roomCode="",started=false,finished=false;
let me={x:-11,z:0,rot:Math.PI/2,health:100,alive:true,weapon:"pistol",ammo:18};
let other={x:11,z:0,rot:-Math.PI/2,health:100,alive:true,weapon:"pistol",ammo:18};
let move={x:0,y:0},yaw=0,pitch=0,lastMove=0,nearPickup=null,weaponMeshes={};
const weaponNames={pistol:"TABANCA",rifle:"TAARRUZ TÜFEĞİ",shotgun:"POMPALI"};
function addPickup(w){if(weaponMeshes[w.id])return;const g=new THREE.Group();const base=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.12,16),mat(0x252a25));base.position.y=.08;g.add(base);const gun=new THREE.Mesh(new THREE.BoxGeometry(.16,.16,.95),metal);gun.position.y=.45;g.add(gun);const glow=new THREE.Mesh(new THREE.TorusGeometry(.65,.035,6,24),mat(0xd0b26e,.4,.3));glow.rotation.x=Math.PI/2;glow.position.y=.15;g.add(glow);g.position.set(w.x,0,w.z);scene.add(g);weaponMeshes[w.id]=g}
function updateHud(){ $("#health").textContent="♥ "+me.health;$("#weapon").textContent=(weaponNames[me.weapon]||"TABANCA")+" · "+me.ammo;$("#enemy").textContent=opponent?("RAKİP ♥ "+other.health):"RAKİP BEKLENİYOR"; }
function updateState(s){
 const mine=s.players.find(p=>p.id===myId),enemy=s.players.find(p=>p.id!==myId);
 if(mine){me={...me,...mine};}
 if(enemy){other={...other,...enemy};opponentId=enemy.id;if(!opponent)opponent=makeSoldier(0x4a5142);opponent.position.set(other.x,0,other.z);opponent.rotation.y=other.rot;opponent.visible=other.alive;}
 for(const w of s.weapons){if(!w.taken)addPickup(w);else if(weaponMeshes[w.id]){scene.remove(weaponMeshes[w.id]);delete weaponMeshes[w.id]}}
 updateHud();
}
socket.on("connect",()=>status.textContent="Bağlandı. Oda oluştur veya arkadaşının kodunu gir.");
socket.on("notice",m=>status.textContent=m);
socket.on("joined",d=>{myId=d.playerId;roomCode=d.code;$("#room").textContent="ODA KODU: "+roomCode;$("#status").textContent="Bu kodu arkadaşına gönder.";});
socket.on("state",updateState);
socket.on("gameStart",()=>{started=true;hud.hidden=false;controls.hidden=false;$("#centerMessage").textContent="TEK CAN. DİKKATLİ OL.";if(!myPlayer)myPlayer=makeSoldier(0x354d5d);});
socket.on("playerMoved",p=>{if(p.id===opponentId){other={...other,...p};if(opponent){opponent.position.set(p.x,0,p.z);opponent.rotation.y=p.rot;}}});
socket.on("pickupNotice",d=>{$("#centerMessage").textContent=(d.player===myId?"SİLAH ALINDI: ":"RAKİP SİLAH BULDU: ")+(weaponNames[d.weapon]||d.weapon);setTimeout(()=>{$("#centerMessage").textContent=""},1800)});
socket.on("shotEvent",d=>{if(d.id!==myId&&d.hit)$("#centerMessage").textContent="VURULDUN!";});
socket.on("matchOver",d=>{finished=true;started=false;$("#centerMessage").textContent=d.winner===myId?"KAZANDIN! SON HAYATTA KALAN SENSİN":"ELENDİN. RAKİBİN KAZANDI.";});
socket.on("opponentLeft",()=>{$("#centerMessage").textContent="Rakip bağlantıyı kesti.";started=false;});
$("#create").onclick=()=>socket.emit("createRoom");
$("#join").onclick=()=>socket.emit("joinRoom",$("#code").value);
const stick=$("#stick"),knob=$("#knob");let stickPointer=null;
stick.addEventListener("pointerdown",e=>{stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)});
stick.addEventListener("pointermove",e=>{if(e.pointerId===stickPointer)stickMove(e)});
function stickMove(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=42,s=len>max?max/len:1;const x=dx*s,y=dy*s;knob.style.transform=`translate(${x}px,${y}px)`;move={x:x/max,y:y/max}}
function resetStick(){stickPointer=null;move={x:0,y:0};knob.style.transform="translate(0,0)"}
stick.addEventListener("pointerup",resetStick);stick.addEventListener("pointercancel",resetStick);
let lookPointer=null,lastLookX=0,lastLookY=0;
$("#lookPad").addEventListener("pointerdown",e=>{lookPointer=e.pointerId;lastLookX=e.clientX;lastLookY=e.clientY;$("#lookPad").setPointerCapture(e.pointerId)});
$("#lookPad").addEventListener("pointermove",e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lastLookX,dy=e.clientY-lastLookY;lastLookX=e.clientX;lastLookY=e.clientY;yaw-=dx*.006;pitch=THREE.MathUtils.clamp(pitch+dy*.004,-.28,.55)});
$("#lookPad").addEventListener("pointerup",()=>lookPointer=null);$("#lookPad").addEventListener("pointercancel",()=>lookPointer=null);
$("#fire").onclick=()=>{if(started&&!finished&&me.alive&&me.ammo>0)socket.emit("shoot")};
$("#pickup").onclick=()=>{if(nearPickup)socket.emit("pickup",nearPickup.id)};
function updateMovement(t){
 if(!myPlayer||!started||!me.alive||finished)return;
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 const speed=.105;
 myPlayer.position.addScaledVector(forward,-move.y*speed);
 myPlayer.position.addScaledVector(right,move.x*speed);
 myPlayer.position.x=THREE.MathUtils.clamp(myPlayer.position.x,-15,15);
 myPlayer.position.z=THREE.MathUtils.clamp(myPlayer.position.z,-15,15);
 me.x=myPlayer.position.x;me.z=myPlayer.position.z;me.rot=yaw;
 myPlayer.rotation.y=yaw;
 const camOffset=new THREE.Vector3(Math.sin(yaw)*4.8,2.65,Math.cos(yaw)*4.8);
 const target=myPlayer.position.clone().add(camOffset);target.y+=pitch*2;
 camera.position.lerp(target,.18);
 const look=myPlayer.position.clone().add(new THREE.Vector3(-Math.sin(yaw)*5,1.55,-Math.cos(yaw)*5));look.y+=pitch*3;
 camera.lookAt(look);
 if(t-lastMove>65){socket.emit("move",{x:me.x,z:me.z,rot:me.rot});lastMove=t}
 nearPickup=null;let best=2.3;
 for(const [id,g] of Object.entries(weaponMeshes)){const d=Math.hypot(g.position.x-me.x,g.position.z-me.z);if(d<best){best=d;nearPickup={id}}}
 $("#pickupPrompt").textContent=nearPickup?"Yakında silah var — SİLAH AL":"";
}
function idleCamera(){if(!myPlayer){camera.position.set(0,15,25);camera.lookAt(0,0,0)}}
function animate(t){requestAnimationFrame(animate);if(myPlayer)updateMovement(t);else idleCamera();for(const g of Object.values(weaponMeshes))g.rotation.y+=.008;renderer.render(scene,camera)}
animate(0);
addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
