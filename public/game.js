
import * as THREE from "three";

const socket = io();
const $ = s => document.querySelector(s);

const lobby = $("#lobby");
const status = $("#status");
const hud = $("#hud");
const controls = $("#controls");

// ======================================================
// GRAFİK MOTORU - MOBİL DOSTU AYARLAR
// ======================================================

const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x89958d);
scene.fog = new THREE.Fog(0x89958d, 42, 125);

const camera = new THREE.PerspectiveCamera(
  65,
  innerWidth / innerHeight,
  0.1,
  180
);

const renderer = new THREE.WebGLRenderer({
  antialias: !isMobile,
  powerPreference: "high-performance"
});

renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.25 : 1.7));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

document.body.appendChild(renderer.domElement);

// ======================================================
// IŞIKLANDIRMA
// ======================================================

scene.add(
  new THREE.HemisphereLight(0xdce9ef, 0x45483a, 2)
);

const sun = new THREE.DirectionalLight(0xffe4b5, 2.4);
sun.position.set(-25, 35, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 768 : 1536, isMobile ? 768 : 1536);
sun.shadow.camera.left = -35;
sun.shadow.camera.right = 35;
sun.shadow.camera.top = 35;
sun.shadow.camera.bottom = -35;
sun.shadow.bias = -0.0003;
scene.add(sun);

// ======================================================
// MALZEMELER VE DOKULAR
// ======================================================

function mat(color, roughness = 0.85, metalness = 0) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness
  });
}

function makeTexture(base, detail, size = 256) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 2.2;

    ctx.globalAlpha = Math.random() * 0.18;
    ctx.fillStyle = detail;
    ctx.fillRect(x, y, r, r);
  }

  ctx.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 2;

  return texture;
}

const groundTexture = makeTexture("#555d4a", "#a2a18a");
groundTexture.repeat.set(18, 18);

const concreteTexture = makeTexture("#777970", "#c1bfb1");
concreteTexture.repeat.set(3, 2);

const roadTexture = makeTexture("#343b3b", "#85847b");
roadTexture.repeat.set(8, 2);

const concrete = new THREE.MeshStandardMaterial({
  map: concreteTexture,
  roughness: 0.95
});

const roadMaterial = new THREE.MeshStandardMaterial({
  map: roadTexture,
  roughness: 1
});

const dark = mat(0x292f2b);
const sand = mat(0x77715d);
const metal = mat(0x414b48, 0.48, 0.55);
const green = mat(0x354c39);
const skin = mat(0xa98262);
const yellow = mat(0xb69a59);

// ======================================================
// NESNE OLUŞTURMA
// ======================================================

function box(x, y, z, sx, sy, sz, material, shadow = true) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    material
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  scene.add(mesh);

  return mesh;
}

// ======================================================
// ARAZİ VE YOLLAR
// ======================================================

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(70, 70),
  new THREE.MeshStandardMaterial({
    map: groundTexture,
    roughness: 1
  })
);

floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.02;
floor.receiveShadow = true;
scene.add(floor);

box(0, -0.12, 0, 70, 0.15, 70, mat(0x414b3d), false);

// Ana asfalt yolu
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 70),
  roadMaterial
);

road.rotation.x = -Math.PI / 2;
road.position.y = 0.015;
scene.add(road);

// Yol çizgileri
for (let z = -32; z < 35; z += 5) {
  box(0, 0.035, z, 0.16, 0.025, 2.2, yellow, false);
}

// Yan yollar
for (const x of [-18, 18]) {
  const sideRoad = new THREE.Mesh(
    new THREE.PlaneGeometry(5, 70),
    roadMaterial
  );

  sideRoad.rotation.x = -Math.PI / 2;
  sideRoad.position.set(x, 0.012, 0);
  scene.add(sideRoad);
}

// ======================================================
// ASKERÎ ÜS ÇEVRE DUVARLARI
// ======================================================

box(0, 1, -34, 70, 2, 1, concrete);
box(0, 1, 34, 70, 2, 1, concrete);
box(-34, 1, 0, 1, 2, 70, concrete);
box(34, 1, 0, 1, 2, 70, concrete);

// Duvar üstü metal koruma
for (let x = -32; x <= 32; x += 4) {
  box(x, 2.1, -34, 0.12, 0.3, 1, metal);
  box(x, 2.1, 34, 0.12, 0.3, 1, metal);
}

// ======================================================
// BİNALAR
// ======================================================

function building(x, z, w, d, h = 3) {
  box(x, h / 2, z, w, h, d, concrete);

  // Çatı
  box(x, h + 0.1, z, w + 0.5, 0.2, d + 0.5, dark);

  // Pencereler
  for (let i = -w / 2 + 1; i < w / 2; i += 2) {
    box(x + i, 1.8, z - d / 2 - 0.04, 0.8, 0.8, 0.08, dark);
  }

  // Kapı
  box(x, 1, z + d / 2 + 0.05, 1.5, 2, 0.12, dark);

  // Çatı havalandırması
  box(x + w / 3, h + 0.45, z, 1.1, 0.5, 1.1, metal);
}

building(-13, -15, 10, 8, 4);
building(13, 15, 10, 8, 4);
building(-18, 10, 7, 7, 3);
building(18, -10, 7, 7, 3);
building(0, -27, 12, 5, 3);

// ======================================================
// HANGARLAR
// ======================================================

function hangar(x, z) {
  building(x, z, 9, 8, 4);

  const roof = box(x, 4.35, z, 9.5, 0.35, 8.5, metal);
  roof.rotation.z = 0.08;

  // Hangar kapısı
  box(x, 1.8, z - 4.08, 5, 3.6, 0.15, dark);

  // Kapı çizgileri
  for (let i = -2; i <= 2; i += 1) {
    box(x + i, 1.8, z - 4.18, 0.06, 3.3, 0.03, metal, false);
  }

  // Yan aydınlatmalar
  for (const side of [-1, 1]) {
    box(x + side * 4.7, 2.8, z, 0.15, 0.25, 0.15, yellow, false);
  }
}

hangar(-9, 7);
hangar(10, -7);

// ======================================================
// GÖZETLEME KULELERİ
// ======================================================

function tower(x, z) {
  box(x, 2, z, 2.5, 4, 2.5, dark);
  box(x, 4.2, z, 4, 0.4, 4, metal);
  box(x, 5.6, z, 3.2, 2.4, 3.2, green);
  box(x, 7, z, 3.8, 0.3, 3.8, metal);

  for (let i = 0; i < 4; i++) {
    box(x, 6.1, z - 1.6 + i * 1.05, 3, 0.12, 0.12, metal);
  }

  // Merdiven
  for (let i = 0; i < 8; i++) {
    box(x - 1.5, 0.4 + i * 0.45, z + 1.8, 0.9, 0.12, 0.35, metal);
  }
}

tower(-29, -29);
tower(29, 29);

// ======================================================
// KUM TORBALARI VE BARİKATLAR
// ======================================================

for (let i = 0; i < 10; i++) {
  const x = (i % 5) * 7 - 14;
  const z = i < 5 ? -3 : 4;

  const bag = box(x, 0.55, z, 2.7, 1.1, 1.1, sand);
  bag.rotation.y = (i % 2) * 0.15;

  box(x, 1.12, z, 2.5, 0.08, 0.95, dark);
}

// Metal bariyerler
for (let i = 0; i < 6; i++) {
  const x = -15 + i * 6;
  box(x, 0.7, 13, 3, 1.4, 0.2, metal);
}

// ======================================================
// AĞAÇLAR
// ======================================================

function tree(x, z, scale = 1) {
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.22, 1.5, 7),
    mat(0x514332)
  );

  trunk.position.y = 0.75;
  group.add(trunk);

  for (let i = 0; i < 3; i++) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry(1.05 - i * 0.16, 2.3, 7),
      mat(i % 2 ? 0x354b34 : 0x293e2e)
    );

    crown.position.y = 1.8 + i * 0.7;
    group.add(crown);
  }

  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  scene.add(group);
}

for (let i = 0; i < 35; i++) {
  const x = Math.sin(i * 4.1) * 29;
  const z = Math.cos(i * 2.3) * 29;

  if (Math.abs(x) < 19 && Math.abs(z) < 19) continue;

  tree(x, z, 0.8 + Math.random() * 0.5);
}

// ======================================================
// SANDIKLAR VE ÇEVRE DETAYLARI
// ======================================================

function crate(x, z) {
  box(x, 0.55, z, 1.3, 1.1, 1.3, sand);

  for (let y = 0.15; y < 1.1; y += 0.35) {
    box(x, y, z + 0.67, 1.2, 0.06, 0.04, dark);
    box(x, y, z - 0.67, 1.2, 0.06, 0.04, dark);
  }

  box(x, 0.55, z, 1.4, 0.08, 1.4, dark);
}

for (const [x, z] of [
  [-5, 3], [5, -3], [-12, 2], [12, -2],
  [-23, 8], [23, -8], [-20, -20], [20, 20]
]) {
  crate(x, z);
}

// ======================================================
// ASKER MODELİ
// ======================================================

function makeSoldier(color) {
  const g = new THREE.Group();

  const uniform = mat(color);
  const vest = mat(0x333a34);
  const boot = mat(0x242925);
  const helmet = mat(0x39483d);
  const pouch = mat(0x55533f);

  // Gövde
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.34, 0.72, 4, 8),
    uniform
  );
  torso.position.y = 1.18;
  torso.castShadow = true;
  g.add(torso);

  // Askerî yelek
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.58, 0.22),
    vest
  );
  plate.position.set(0, 1.25, -0.22);
  g.add(plate);

  // Cepler
  for (const side of [-1, 1]) {
    const pocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.22, 0.12),
      pouch
    );

    pocket.position.set(side * 0.19, 1.22, -0.36);
    g.add(pocket);
  }

  // Kafa
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 12, 10),
    skin
  );
  head.position.y = 1.85;
  g.add(head);

  // Kask
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    helmet
  );
  hat.position.y = 1.98;
  g.add(hat);

  // Bacaklar ve kollar
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.12, 0.56, 3, 6),
      uniform
    );

    leg.position.set(side * 0.18, 0.48, 0);
    g.add(leg);

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.14, 0.35),
      boot
    );

    shoe.position.set(side * 0.18, 0.12, -0.08);
    g.add(shoe);

    const arm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.52, 3, 6),
      uniform
    );

    arm.position.set(side * 0.4, 1.25, -0.05);
    arm.rotation.z = side * -0.3;
    g.add(arm);
  }

  // Silah
  const gun = new THREE.Group();

  const barrel = new THREE.Mesh(
    new THREE.BoxGeometry(0.13, 0.13, 0.85),
    metal
  );

  barrel.position.z = -0.45;
  gun.add(barrel);

  const stock = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.18, 0.35),
    dark
  );

  stock.position.z = 0.12;
  gun.add(stock);

  const grip = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.3, 0.14),
    dark
  );

  grip.position.set(0, -0.17, -0.1);
  gun.add(grip);

  gun.position.set(0.34, 1.25, -0.28);
  g.add(gun);

  // Namlu parlaması
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({
      color: 0xffa52b,
      transparent: true,
      opacity: 0
    })
  );

  flash.position.set(0.34, 1.25, -0.95);
  g.add(flash);

  g.userData.gun = gun;
  g.userData.flash = flash;

  scene.add(g);
  return g;
}

// ======================================================
// OYUNCU DURUMU
// ======================================================

let myId = null;
let myPlayer = null;
let opponent = null;
let opponentId = null;
let roomCode = "";
let started = false;
let finished = false;

let me = {
  x: -11,
  z: 0,
  rot: Math.PI / 2,
  health: 100,
  alive: true,
  weapon: "pistol",
  ammo: 18
};

let other = {
  x: 11,
  z: 0,
  rot: -Math.PI / 2,
  health: 100,
  alive: true,
  weapon: "pistol",
  ammo: 18
};

let move = { x: 0, y: 0 };
let yaw = 0;
let pitch = 0;
let lastMove = 0;
let nearPickup = null;

const weaponMeshes = {};

const weaponNames = {
  pistol: "TABANCA",
  rifle: "TAARRUZ TÜFEĞİ",
  shotgun: "POMPALI"
};

// ======================================================
// YERDEKİ SİLAHLAR
// ======================================================

function addPickup(w) {
  if (weaponMeshes[w.id]) return;

  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16),
    mat(0x252a25)
  );

  base.position.y = 0.08;
  g.add(base);

  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.16, 0.95),
    metal
  );

  gun.position.y = 0.45;
  g.add(gun);

  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(0.65, 0.035, 6, 24),
    mat(0xd0b26e, 0.4, 0.3)
  );

  glow.rotation.x = Math.PI / 2;
  glow.position.y = 0.15;
  g.add(glow);

  g.position.set(w.x, 0, w.z);
  scene.add(g);

  weaponMeshes[w.id] = g;
}

// ======================================================
// HUD
// ======================================================

function updateHud() {
  $("#health").textContent = "♥ " + me.health;

  $("#weapon").textContent =
    (weaponNames[me.weapon] || "TABANCA") + " · " + me.ammo;

  $("#enemy").textContent = opponent
    ? "RAKİP ♥ " + other.health
    : "RAKİP BEKLENİYOR";
}

function updateState(s) {
  const mine = s.players.find(p => p.id === myId);
  const enemy = s.players.find(p => p.id !== myId);

  if (mine) {
    me = { ...me, ...mine };
  }

  if (enemy) {
    other = { ...other, ...enemy };
    opponentId = enemy.id;

    if (!opponent) {
      opponent = makeSoldier(0x4a5142);
    }

    opponent.position.set(other.x, 0, other.z);
    opponent.rotation.y = other.rot;
    opponent.visible = other.alive;
  }

  for (const w of s.weapons) {
    if (!w.taken) {
      addPickup(w);
    } else if (weaponMeshes[w.id]) {
      scene.remove(weaponMeshes[w.id]);
      delete weaponMeshes[w.id];
    }
  }

  updateHud();
}

// ======================================================
// ÇEVRİM İÇİ SİSTEM
// ======================================================

socket.on("connect", () => {
  status.textContent = "Bağlandı. Oda oluştur veya arkadaşının kodunu gir.";
});

socket.on("notice", m => {
  status.textContent = m;
});

socket.on("joined", d => {
  myId = d.playerId;
  roomCode = d.code;

  $("#room").textContent = "ODA KODU: " + roomCode;
  $("#status").textContent = "Bu kodu arkadaşına gönder.";
});

socket.on("state", updateState);

socket.on("gameStart", () => {
  started = true;
  hud.hidden = false;
  controls.hidden = false;

  $("#centerMessage").textContent = "TEK CAN. DİKKATLİ OL.";

  if (!myPlayer) {
    myPlayer = makeSoldier(0x354d5d);
  }

  myPlayer.position.set(me.x, 0, me.z);
  myPlayer.rotation.y = me.rot;
});

socket.on("playerMoved", p => {
  if (p.id === opponentId) {
    other = { ...other, ...p };

    if (opponent) {
      opponent.position.set(p.x, 0, p.z);
      opponent.rotation.y = p.rot;
    }
  }
});

socket.on("pickupNotice", d => {
  $("#centerMessage").textContent =
    (d.player === myId ? "SİLAH ALINDI: " : "RAKİP SİLAH BULDU: ") +
    (weaponNames[d.weapon] || d.weapon);

  setTimeout(() => {
    $("#centerMessage").textContent = "";
  }, 1800);
});

socket.on("shotEvent", d => {
  if (d.id !== myId && d.hit) {
    $("#centerMessage").textContent = "VURULDUN!";
  }
});

socket.on("matchOver", d => {
  finished = true;
  started = false;

  $("#centerMessage").textContent =
    d.winner === myId
      ? "KAZANDIN! SON HAYATTA KALAN SENSİN"
      : "ELENDİN. RAKİBİN KAZANDI.";
});

socket.on("opponentLeft", () => {
  $("#centerMessage").textContent = "Rakip bağlantıyı kesti.";
  started = false;
});

// ======================================================
// ODA KURMA VE KATILMA
// ======================================================

$("#create").onclick = () => socket.emit("createRoom");

$("#join").onclick = () => {
  socket.emit("joinRoom", $("#code").value);
};

// ======================================================
// TELEFON JOYSTICK KONTROLÜ
// ======================================================

const stick = $("#stick");
const knob = $("#knob");

let stickPointer = null;

stick.addEventListener("pointerdown", e => {
  stickPointer = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  stickMove(e);
});

stick.addEventListener("pointermove", e => {
  if (e.pointerId === stickPointer) stickMove(e);
});

function stickMove(e) {
  const r = stick.getBoundingClientRect();

  const dx = e.clientX - (r.left + r.width / 2);
  const dy = e.clientY - (r.top + r.height / 2);

  const len = Math.hypot(dx, dy);
  const max = 42;
  const scale = len > max ? max / len : 1;

  const x = dx * scale;
  const y = dy * scale;

  knob.style.transform = `translate(${x}px,${y}px)`;

  move = {
    x: x / max,
    y: y / max
  };
}

function resetStick() {
  stickPointer = null;
  move = { x: 0, y: 0 };
  knob.style.transform = "translate(0,0)";
}

stick.addEventListener("pointerup", resetStick);
stick.addEventListener("pointercancel", resetStick);

// ======================================================
// KAMERA KONTROLÜ
// ======================================================

let lookPointer = null;
let lastLookX = 0;
let lastLookY = 0;

$("#lookPad").addEventListener("pointerdown", e => {
  lookPointer = e.pointerId;
  lastLookX = e.clientX;
  lastLookY = e.clientY;

  $("#lookPad").setPointerCapture(e.pointerId);
});

$("#lookPad").addEventListener("pointermove", e => {
  if (e.pointerId !== lookPointer) return;

  const dx = e.clientX - lastLookX;
  const dy = e.clientY - lastLookY;

  lastLookX = e.clientX;
  lastLookY = e.clientY;

  yaw -= dx * 0.006;

  pitch = THREE.MathUtils.clamp(
    pitch + dy * 0.004,
    -0.28,
    0.55
  );
});

$("#lookPad").addEventListener("pointerup", () => {
  lookPointer = null;
});

$("#lookPad").addEventListener("pointercancel", () => {
  lookPointer = null;
});

// ======================================================
// ATEŞ ETME VE NAMLU PARLAMASI
// ======================================================

let flashTime = 0;

$("#fire").onclick = () => {
  if (!started || finished || !me.alive || me.ammo <= 0) return;

  socket.emit("shoot");

  if (myPlayer && myPlayer.userData.flash) {
    myPlayer.userData.flash.material.opacity = 1;
    flashTime = 0.09;
  }
};

// ======================================================
// SİLAH TOPLAMA
// ======================================================

$("#pickup").onclick = () => {
  if (nearPickup) {
    socket.emit("pickup", nearPickup.id);
  }
};

// ======================================================
// OYUNCU HAREKETİ
// ======================================================

function updateMovement(t) {
  if (!myPlayer || !started || !me.alive || finished) return;

  const forward = new THREE.Vector3(
    -Math.sin(yaw), 0, -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw), 0, -Math.sin(yaw)
  );

  const speed = 0.105;

  myPlayer.position.addScaledVector(forward, -move.y * speed);
  myPlayer.position.addScaledVector(right, move.x * speed);

  myPlayer.position.x = THREE.MathUtils.clamp(
    myPlayer.position.x, -32, 32
  );

  myPlayer.position.z = THREE.MathUtils.clamp(
    myPlayer.position.z, -32, 32
  );

  me.x = myPlayer.position.x;
  me.z = myPlayer.position.z;
  me.rot = yaw;

  myPlayer.rotation.y = yaw;

  // Üçüncü şahıs kamera
  const camOffset = new THREE.Vector3(
    Math.sin(yaw) * 4.8,
    2.65,
    Math.cos(yaw) * 4.8
  );

  const target = myPlayer.position.clone().add(camOffset);
  target.y += pitch * 2;

  camera.position.lerp(target, 0.18);

  const look = myPlayer.position.clone().add(
    new THREE.Vector3(
      -Math.sin(yaw) * 5,
      1.55,
      -Math.cos(yaw) * 5
    )
  );

  look.y += pitch * 3;
  camera.lookAt(look);

  // Sunucuya hareket gönder
  if (t - lastMove > 65) {
    socket.emit("move", {
      x: me.x,
      z: me.z,
      rot: me.rot
    });

    lastMove = t;
  }

  // Yakındaki silahı bul
  nearPickup = null;

  let best = 2.3;

  for (const [id, g] of Object.entries(weaponMeshes)) {
    const d = Math.hypot(
      g.position.x - me.x,
      g.position.z - me.z
    );

    if (d < best) {
      best = d;
      nearPickup = { id };
    }
  }

  $("#pickupPrompt").textContent = nearPickup
    ? "Yakında silah var — SİLAH AL"
    : "";
}

// ======================================================
// KAMERA BEKLEME MODU
// ======================================================

function idleCamera() {
  if (!myPlayer) {
    camera.position.set(0, 18, 32);
    camera.lookAt(0, 0, 0);
  }
}

// ======================================================
// ANA OYUN DÖNGÜSÜ
// ======================================================

function animate(t) {
  requestAnimationFrame(animate);

  if (myPlayer) {
    updateMovement(t);
  } else {
    idleCamera();
  }

  // Yerdeki silahların animasyonu
  for (const g of Object.values(weaponMeshes)) {
    g.rotation.y += 0.008;
  }

  // Ateş parlamasını kapat
  if (flashTime > 0 && myPlayer?.userData.flash) {
    flashTime -= 0.016;

    myPlayer.userData.flash.material.opacity =
      Math.max(0, flashTime / 0.09);
  }

  renderer.render(scene, camera);
}

animate(0);

// ======================================================
// EKRAN BOYUTU
// ======================================================

addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, isMobile ? 1.25 : 1.7)
  );
});
