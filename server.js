
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(express.static("public"));

app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

// Oyun ayarları
const MAX_PLAYERS = 2;
const MAX_HEALTH = 100;
const MOVE_LIMIT = 15;

const rooms = new Map();

const WEAPON_SPAWNS = [
  { id: "rifle1", x: -5, z: 4, weapon: "rifle" },
  { id: "shotgun1", x: 5, z: -4, weapon: "shotgun" },
  { id: "rifle2", x: 0, z: 8, weapon: "rifle" },
  { id: "shotgun2", x: 0, z: -8, weapon: "shotgun" }
];

const WEAPON_SETTINGS = {
  pistol: {
    damage: 34,
    range: 25,
    accuracy: 0.20,
    cooldown: 400,
    magazine: 18
  },
  rifle: {
    damage: 25,
    range: 35,
    accuracy: 0.18,
    cooldown: 160,
    magazine: 90
  },
  shotgun: {
    damage: 45,
    range: 11,
    accuracy: 0.42,
    cooldown: 850,
    magazine: 24
  }
};

// Güvenli oda kodu üret
function createRoomCode() {
  let code;

  do {
    code = Math.random()
      .toString(36)
      .substring(2, 8)
      .toUpperCase();
  } while (rooms.has(code));

  return code;
}

// Yeni oyuncu oluştur
function createPlayer(id, x, rotation) {
  return {
    id,
    x,
    z: 0,
    rot: rotation,
    health: MAX_HEALTH,
    alive: true,
    weapon: "pistol",
    ammo: WEAPON_SETTINGS.pistol.magazine,
    lastShot: 0
  };
}

// Odanın herkese gönderilecek durumunu hazırla
function getRoomState(room) {
  return {
    players: Array.from(room.players.values()).map(player => ({
      id: player.id,
      x: player.x,
      z: player.z,
      rot: player.rot,
      health: player.health,
      alive: player.alive,
      weapon: player.weapon,
      ammo: player.ammo
    })),
    weapons: room.weapons
  };
}

// Oyun durumunu oyunculara gönder
function sendRoomState(room) {
  io.to(room.code).emit("state", getRoomState(room));
}

// Odayı bitir
function finishMatch(room, winnerId) {
  if (room.finished) return;

  room.finished = true;
  room.started = false;

  io.to(room.code).emit("matchOver", {
    winner: winnerId
  });

  console.log("Maç bitti:", room.code);
}

// Oyuncunun odasını bul
function getPlayerRoom(socket) {
  const code = socket.data.roomCode;

  if (!code) return null;

  return rooms.get(code) || null;
}

// Bağlantı
io.on("connection", socket => {
  console.log("Oyuncu bağlandı:", socket.id);

  // ODA OLUŞTUR
  socket.on("createRoom", () => {
    if (socket.data.roomCode) {
      socket.emit("notice", "Zaten bir odadasın.");
      return;
    }

    const code = createRoomCode();

    const room = {
      code,
      players: new Map(),
      weapons: WEAPON_SPAWNS.map(weapon => ({
        ...weapon,
        taken: false
      })),
      started: false,
      finished: false
    };

    const player = createPlayer(
      socket.id,
      -11,
      Math.PI / 2
    );

    room.players.set(socket.id, player);

    rooms.set(code, room);

    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      playerId: socket.id,
      code
    });

    sendRoomState(room);

    console.log("Oda oluşturuldu:", code);
  });

  // ODAYA KATIL
  socket.on("joinRoom", rawCode => {
    if (socket.data.roomCode) {
      socket.emit("notice", "Önce bulunduğun odadan ayrılmalısın.");
      return;
    }

    const code = String(rawCode || "")
      .trim()
      .toUpperCase();

    if (!code) {
      socket.emit("notice", "Oda kodunu yazmalısın.");
      return;
    }

    const room = rooms.get(code);

    if (!room) {
      socket.emit("notice", "Böyle bir oda bulunamadı.");
      return;
    }

    if (room.players.size >= MAX_PLAYERS) {
      socket.emit("notice", "Bu oda dolu.");
      return;
    }

    if (room.started || room.finished) {
      socket.emit("notice", "Bu oyun başlamış veya bitmiş.");
      return;
    }

    const player = createPlayer(
      socket.id,
      11,
      -Math.PI / 2
    );

    room.players.set(socket.id, player);

    socket.join(code);
    socket.data.roomCode = code;

    socket.emit("joined", {
      playerId: socket.id,
      code
    });

    room.started = true;

    io.to(code).emit("gameStart");

    sendRoomState(room);

    console.log("Odaya oyuncu katıldı:", code);
  });

  // OYUNCU HAREKETİ
  socket.on("move", data => {
    const room = getPlayerRoom(socket);

    if (!room || !room.started || room.finished) return;

    const player = room.players.get(socket.id);

    if (!player || !player.alive) return;

    const x = Number(data?.x);
    const z = Number(data?.z);
    const rot = Number(data?.rot);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      !Number.isFinite(rot)
    ) {
      return;
    }

    player.x = Math.max(
      -MOVE_LIMIT,
      Math.min(MOVE_LIMIT, x)
    );

    player.z = Math.max(
      -MOVE_LIMIT,
      Math.min(MOVE_LIMIT, z)
    );

    player.rot = rot;

    socket.to(room.code).emit("playerMoved", {
      id: player.id,
      x: player.x,
      z: player.z,
      rot: player.rot
    });
  });

  // YERDEN SİLAH AL
  socket.on("pickup", weaponId => {
    const room = getPlayerRoom(socket);

    if (!room || !room.started || room.finished) return;

    const player = room.players.get(socket.id);

    if (!player || !player.alive) return;

    const weapon = room.weapons.find(item =>
      item.id === weaponId && !item.taken
    );

    if (!weapon) return;

    const distance = Math.hypot(
      player.x - weapon.x,
      player.z - weapon.z
    );

    if (distance > 3) return;

    weapon.taken = true;
    player.weapon = weapon.weapon;

    player.ammo = WEAPON_SETTINGS[weapon.weapon].magazine;

    io.to(room.code).emit("pickupNotice", {
      player: socket.id,
      weapon: weapon.weapon
    });

    sendRoomState(room);

    console.log(
      socket.id,
      "silah aldı:",
      weapon.weapon
    );
  });

  // ATEŞ ET
  socket.on("shoot", () => {
    const room = getPlayerRoom(socket);

    if (!room || !room.started || room.finished) return;

    const player = room.players.get(socket.id);

    if (!player || !player.alive) return;

    const settings = WEAPON_SETTINGS[player.weapon];

    if (!settings || player.ammo <= 0) return;

    const now = Date.now();

    if (now - player.lastShot < settings.cooldown) {
      return;
    }

    player.lastShot = now;
    player.ammo--;

    const enemy = Array.from(room.players.values())
      .find(item => item.id !== socket.id);

    let hit = false;

    if (enemy && enemy.alive) {
      const dx = enemy.x - player.x;
      const dz = enemy.z - player.z;

      const distance = Math.hypot(dx, dz);

      // Oyuncunun baktığı yön ile rakibin yönünü karşılaştır
      const targetAngle = Math.atan2(-dx, -dz);

      const angleDifference = Math.atan2(
        Math.sin(targetAngle - player.rot),
        Math.cos(targetAngle - player.rot)
      );

      if (
        distance <= settings.range &&
        Math.abs(angleDifference) <= settings.accuracy
      ) {
        hit = true;

        enemy.health = Math.max(
          0,
          enemy.health - settings.damage
        );

        if (enemy.health <= 0) {
          enemy.alive = false;
          finishMatch(room, player.id);
        }
      }
    }

    io.to(room.code).emit("shotEvent", {
      id: socket.id,
      hit
    });

    sendRoomState(room);
  });

  // OYUNCU BAĞLANTISI KESİLİRSE
  socket.on("disconnect", () => {
    const room = getPlayerRoom(socket);

    if (!room) {
      console.log("Oyuncu ayrıldı:", socket.id);
      return;
    }

    const wasStarted = room.started;
    room.players.delete(socket.id);

    if (wasStarted && !room.finished) {
      io.to(room.code).emit("opponentLeft");
      finishMatch(room, null);
    }

    if (room.players.size === 0) {
      rooms.delete(room.code);
      console.log("Oda silindi:", room.code);
    } else {
      sendRoomState(room);
    }

    console.log("Oyuncu ayrıldı:", socket.id);
  });
});

// SUNUCUYU BAŞLAT
const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("Askerî Üs oyunu çalışıyor!");
  console.log("Port:", PORT);
});
