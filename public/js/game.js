/* Gaon Militia - Complete 2D Jetpack Arena Shooter Engine + Multiplayer + Cattle & Bot AI */

(function () {
  const { CHARACTERS, WEAPONS, WEAPON_MAP, LOADOUTS, MAPS } = window.GM_DATA;
  const AUDIO = window.GM_AUDIO;
  const SPRITES = window.GM_SPRITES;

  const GRAVITY = 1050;
  const JETPACK_THRUST = 1520;
  const MAX_RISE = -340;
  const MAX_FALL = 560;
  const MOVE_SPEED = 265;
  const BOT_NAMES = ["GullyBoss", "Chacha_OP", "Bittu_Pro", "Raju_Bhai", "SinghamJr", "Daku_99"];

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const canvas = $("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI state
  let selectedChar = "boss";
  let selectedMap = "gaon";
  let selectedLoadout = "balanced";
  let selectedMode = "ffa"; // "ffa" | "tdm"
  let selectedBots = 4;
  let selectedScoreLimit = 15;
  let isSolo = true;
  let gameRunning = false;
  let armoryOpen = false;
  let showScoreboard = false;

  // Network state
  let ws = null;
  let wsConnected = false;
  let myNetId = "local";
  let currentRoom = null;
  let isHost = true;
  let lastNetSend = 0;
  let lastHostSync = 0;
  let pendingWsCallbacks = [];
  let wsHeartbeatTimer = null;
  let wsReconnectTimer = null;

  // World state
  let map = MAPS.gaon;
  let players = new Map();
  let bullets = [];
  let grenades = [];
  let gasClouds = [];
  let particles = [];
  let casings = [];
  let muzzleFlashes = [];
  let floatingTexts = [];
  let killFeed = [];
  let weaponDrops = [];
  let itemDrops = [];
  let cattle = [];
  let clouds = [];
  let matchTimer = 240;
  let matchEnded = false;
  let timeNow = 0;
  let lastFrame = 0;
  let hitMarkerTimer = 0;
  let hudAccum = 0;
  let killFeedDirty = true;
  let lastScoreboardUpdate = 0;

  // Camera + Manual Scope Switcher (1x / 2x / 3x / 4x / 6x)
  const SCOPE_LEVELS = [1, 2, 3, 4, 6];
  const SCOPE_ZOOM = { 1: 1.0, 2: 0.72, 3: 0.56, 4: 0.45, 6: 0.34 };
  let scopeIndex = 0;
  const cam = { x: 1200, y: 800, zoom: 1.0, shake: 0 };

  function cycleScope(dir = 1) {
    scopeIndex = (scopeIndex + dir + SCOPE_LEVELS.length) % SCOPE_LEVELS.length;
    const lvl = SCOPE_LEVELS[scopeIndex];
    if ($("btnScope")) $("btnScope").textContent = `🔭 ${lvl}x`;
    showFsToast(`Scope: ${lvl}x`, 1100);
  }

  // Input state
  const keys = {};
  const mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };
  const touchMove = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  const touchAim = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0, firing: false };
  let touchBoostBtn = false;
  const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;

  let fsToastTimer = null;
  function showFsToast(text, ms = 4200) {
    const el = $("fsToast");
    if (!el) return;
    el.textContent = text;
    el.classList.remove("hidden");
    if (fsToastTimer) clearTimeout(fsToastTimer);
    fsToastTimer = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function isIOSDevice() {
    return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  }

  function tryEnterFullscreen(showGuideIfUnsupported = false) {
    try {
      // Already running as installed Home Screen PWA (true fullscreen!)
      if (window.navigator.standalone || window.matchMedia("(display-mode: standalone)").matches) {
        if (showGuideIfUnsupported) showFsToast("Already running in App Fullscreen! ✅", 2000);
        return;
      }
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
      if (req && !isIOSDevice()) {
        const res = req.call(el, { navigationUI: "hide" });
        if (res && typeof res.then === "function") {
          res
            .then(() => {
              if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock("landscape").catch(() => {});
              }
              if (showGuideIfUnsupported) showFsToast("Fullscreen ON! ✅", 1800);
            })
            .catch(() => {
              if (showGuideIfUnsupported) {
                showFsToast("Android Chrome: ⋮ menu → 'Install App / Add to Home Screen' se 100% fullscreen chalega!", 5200);
              }
            });
        } else if (screen.orientation && screen.orientation.lock) {
          screen.orientation.lock("landscape").catch(() => {});
        }
      } else if (showGuideIfUnsupported) {
        if (isIOSDevice()) {
          showFsToast("iPhone pe true Fullscreen ke liye: Share (⬆️) → 'Add to Home Screen' dabao aur app icon se kholo!", 6000);
        } else {
          showFsToast("Browser menu (⋮) → 'Add to Home Screen / Install App' se Fullscreen chalega!", 5200);
        }
      }
      setTimeout(() => window.scrollTo(0, 1), 120);
    } catch (_) {
      if (showGuideIfUnsupported) {
        showFsToast("Browser menu → 'Add to Home Screen' karke Fullscreen mein khelo!", 5000);
      }
    }
  }

  function checkOrientation() {
    const hint = $("rotateHint");
    if (!hint) return;
    const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
    const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    const isPortraitPhone = isTouch && gameRunning && vh > vw;
    hint.classList.toggle("hidden", !isPortraitPhone);
  }

  function resizeCanvas() {
    const vw = window.visualViewport ? Math.round(window.visualViewport.width) : window.innerWidth;
    const vh = window.visualViewport ? Math.round(window.visualViewport.height) : window.innerHeight;
    canvas.width = vw;
    canvas.height = vh;
    checkOrientation();
  }
  window.addEventListener("resize", resizeCanvas);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resizeCanvas);
  window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 180));
  document.addEventListener("gesturestart", (e) => e.preventDefault());
  resizeCanvas();

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }
  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }
  function dist(x1, y1, x2, y2) {
    return Math.hypot(x2 - x1, y2 - y1);
  }
  function rectHit(ax, ay, aw, ah, bx, by, bw, bh) {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  function makeGunSlot(weaponId) {
    const w = WEAPON_MAP[weaponId] || WEAPON_MAP.pistol;
    return {
      id: w.id,
      ammo: w.magSize,
      reserve: w.reserve,
      reloadTimer: 0,
    };
  }

  function getCharDef(charId) {
    return CHARACTERS.find((c) => c.id === charId) || CHARACTERS[0];
  }

  function randomQuote(charId) {
    const ch = getCharDef(charId);
    return ch.quotes[Math.floor(Math.random() * ch.quotes.length)];
  }

  function createPlayer(id, name, charId, isBot = false, team = 0) {
    const ch = getCharDef(charId);
    const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || { x: 400, y: 800 };
    const lo = LOADOUTS.find((l) => l.id === selectedLoadout) || LOADOUTS[0];
    return {
      id,
      name,
      charId: ch.id,
      isBot,
      team,
      teamMode: selectedMode === "tdm",
      x: sp.x + rand(-25, 25),
      y: sp.y,
      vx: 0,
      vy: 0,
      w: 26,
      h: 46,
      aimAngle: 0,
      onGround: false,
      crouching: false,
      thrusting: false,
      fuel: 100,
      maxFuel: 100,
      hp: ch.maxHp,
      maxHp: ch.maxHp,
      armor: ch.startArmor,
      alive: true,
      respawnTimer: 0,
      regenDelay: 0,
      hitFlash: 0,
      recoil: 0,
      fireCooldown: 0,
      meleeTimer: 0,
      meleeCooldown: 0,
      slots: [makeGunSlot(lo.primary), makeGunSlot(lo.secondary)],
      activeSlot: 0,
      dualWield: lo.primary === lo.secondary && WEAPON_MAP[lo.primary].dual,
      grenades: ch.startGrenades,
      throwableType: "frag", // "frag" | "proxy" | "gas"
      kills: 0,
      deaths: 0,
      streak: 0,
      bubbleText: "",
      bubbleTimer: 0,
      // Bot AI memory
      aiTimer: 0,
      aiStrafe: 1,
      aiTargetId: null,
      aiJumpTimer: 0,
      aiGrenadeCd: 4,
      lastAttackerId: null,
    };
  }

  function getLocalPlayer() {
    return players.get(myNetId);
  }

  // ===== INITIALIZE MAP OBJECTS =====
  function setupWorld(mapId) {
    map = MAPS[mapId] || MAPS.gaon;
    bullets = [];
    grenades = [];
    gasClouds = [];
    particles = [];
    casings = [];
    muzzleFlashes = [];
    floatingTexts = [];
    killFeed = [];
    matchTimer = currentRoom ? currentRoom.timeLimit : 240;
    matchEnded = false;

    // Generate soft parallax clouds
    clouds = [];
    for (let i = 0; i < 12; i++) {
      clouds.push({
        x: rand(0, map.width),
        y: rand(60, 310),
        w: rand(120, 240),
        h: rand(34, 64),
        speed: rand(8, 22),
      });
    }

    weaponDrops = map.weaponSpawns.map((s, idx) => ({
      id: "wd" + idx,
      x: s.x,
      y: s.y,
      weaponId: s.w,
      available: true,
      respawnTimer: 0,
    }));

    itemDrops = map.itemSpawns.map((s, idx) => ({
      id: "it" + idx,
      x: s.x,
      y: s.y,
      kind: s.kind,
      available: true,
      respawnTimer: 0,
    }));

    cattle = map.cattleSpawns.map((s, idx) => ({
      id: "ct" + idx,
      kind: s.kind, // "cow" | "buffalo"
      x: s.x,
      y: s.y,
      groundY: s.y,
      minX: s.minX,
      maxX: s.maxX,
      vx: s.kind === "buffalo" ? 28 : 24,
      facing: idx % 2 === 0 ? 1 : -1,
      waitTimer: rand(0.5, 3.0),
      chargeTimer: 0,
      hopY: 0,
      hopVy: 0,
      mooCooldown: rand(2, 6),
      bubbleText: "",
      bubbleTimer: 0,
      animSeed: Math.random() * 20,
      bumpCd: 0,
    }));
  }

  // ===== START MATCH (SOLO OR MULTIPLAYER) =====
  function startSoloMatch() {
    AUDIO.unlock();
    isSolo = true;
    isHost = true;
    myNetId = "local";
    currentRoom = null;
    players.clear();
    setupWorld(selectedMap);

    const playerName = ($("playerName").value || "Inspector").trim().slice(0, 18);
    const local = createPlayer(myNetId, playerName, selectedChar, false, 0);
    players.set(myNetId, local);

    // Spawn AI Bots cycling through all 3 detective characters
    for (let i = 0; i < selectedBots; i++) {
      const bid = "bot" + i;
      const bChar = CHARACTERS[(i + 1) % CHARACTERS.length].id;
      const team = selectedMode === "tdm" ? (i + 1) % 2 : i + 1;
      const bot = createPlayer(bid, BOT_NAMES[i % BOT_NAMES.length], bChar, true, team);
      // Give bots varied fun guns!
      const funGuns = ["ak47", "m4", "mp5", "shotgun", "uzi", "aug", "magnum", "sniper", "plasma"];
      bot.slots[0] = makeGunSlot(funGuns[i % funGuns.length]);
      bot.slots[1] = makeGunSlot("pistol");
      players.set(bid, bot);
    }

    cam.x = local.x;
    cam.y = local.y;
    enterGameView();
    addKillFeed("Match started! Watch out for cows & buffalos 🐄", "#fde047");
    showBubble(local, randomQuote(local.charId), 2.4);
  }

  function startMultiplayerMatch(roomInfo) {
    AUDIO.unlock();
    isSolo = false;
    currentRoom = roomInfo;
    isHost = roomInfo.hostId === myNetId;
    selectedMap = roomInfo.mapId;
    selectedMode = roomInfo.mode;
    selectedScoreLimit = roomInfo.scoreLimit;
    players.clear();
    setupWorld(selectedMap);

    for (const pm of roomInfo.players) {
      const p = createPlayer(pm.id, pm.name, pm.charId, false, pm.team || 0);
      if (pm.id === myNetId) {
        const lo = LOADOUTS.find((l) => l.id === selectedLoadout) || LOADOUTS[0];
        p.slots = [makeGunSlot(lo.primary), makeGunSlot(lo.secondary)];
        p.dualWield = lo.primary === lo.secondary && WEAPON_MAP[lo.primary].dual;
      }
      players.set(pm.id, p);
    }

    for (let i = 0; i < (roomInfo.botCount || 0); i++) {
      const bid = "bot" + i;
      const bChar = CHARACTERS[(i + 1) % CHARACTERS.length].id;
      const team = selectedMode === "tdm" ? i % 2 : i + 10;
      const bot = createPlayer(bid, BOT_NAMES[i % BOT_NAMES.length], bChar, true, team);
      const funGuns = ["ak47", "mp5", "shotgun", "uzi", "m4", "plasma"];
      bot.slots[0] = makeGunSlot(funGuns[i % funGuns.length]);
      players.set(bid, bot);
    }

    const local = getLocalPlayer();
    if (local) {
      cam.x = local.x;
      cam.y = local.y;
      showBubble(local, randomQuote(local.charId), 2.5);
    }
    enterGameView();
    addKillFeed(`Room ${roomInfo.code} LIVE! ${roomInfo.players.length} players online`, "#38bdf8");
  }

  function enterGameView() {
    $("menuOverlay").classList.add("hidden");
    $("lobbyOverlay").classList.add("hidden");
    $("gameOverOverlay").classList.add("hidden");
    $("hud").classList.remove("hidden");
    if (isTouch) {
      $("touchControls").classList.remove("hidden");
      tryEnterFullscreen();
    }
    gameRunning = true;
    armoryOpen = false;
    AUDIO.stopWinner();
    const wv = $("winnerVideo");
    if (wv) {
      try { wv.pause(); wv.currentTime = 0; } catch (_) {}
    }
    $("armoryDrawer").classList.add("hidden");
    checkOrientation();
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  function backToMenu() {
    gameRunning = false;
    checkOrientation();
    AUDIO.updateJetpack(false);
    AUDIO.stopWinner();
    const wv = $("winnerVideo");
    if (wv) {
      try { wv.pause(); wv.currentTime = 0; } catch (_) {}
    }
    $("hud").classList.add("hidden");
    $("touchControls").classList.add("hidden");
    $("gameOverOverlay").classList.add("hidden");
    $("armoryDrawer").classList.add("hidden");
    $("menuOverlay").classList.remove("hidden");
    if (ws && currentRoom) {
      wsSend({ type: "leave_room" });
      currentRoom = null;
    }
  }

  // ===== WEBSOCKET MULTIPLAYER =====
  function wsUrl() {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${location.host}/ws`;
  }

  function wsSend(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
    }
  }

  function showMpMsg(text, color = "#fde047") {
    const el = $("mpMsg");
    if (el) {
      el.textContent = text;
      el.style.color = color;
    }
  }

  function flushWsCallbacks() {
    const q = pendingWsCallbacks;
    pendingWsCallbacks = [];
    for (const fn of q) {
      try { fn(); } catch (_) {}
    }
  }

  function connectWS(cb) {
    if (location.protocol === "file:") {
      updateNetStatus("Offline mode (run server.py for multiplayer)", false);
      if (cb) showMpMsg("Multiplayer ke liye online link kholo: gaon-militia.onrender.com", "#f87171");
      return;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (cb) cb();
      return;
    }
    if (cb) pendingWsCallbacks.push(cb);
    if (ws && ws.readyState === WebSocket.CONNECTING) {
      updateNetStatus("Connecting to server…", false);
      return;
    }
    if (wsReconnectTimer) {
      clearTimeout(wsReconnectTimer);
      wsReconnectTimer = null;
    }
    updateNetStatus("Connecting to server…", false);
    try {
      ws = new WebSocket(wsUrl());
    } catch (e) {
      updateNetStatus("Server unreachable — Solo vs Bots ready!", false);
      showMpMsg("Server se connect nahi ho paya — refresh karo!", "#f87171");
      pendingWsCallbacks = [];
      return;
    }
    ws.onopen = () => {
      wsConnected = true;
      updateNetStatus("Online! Create or Join a Room", true);
      showMpMsg("");
      wsSend({ type: "list_rooms" });
      if (wsHeartbeatTimer) clearInterval(wsHeartbeatTimer);
      wsHeartbeatTimer = setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          wsSend({ type: "ping", t: Date.now() });
        }
      }, 20000);
      flushWsCallbacks();
    };
    ws.onclose = () => {
      wsConnected = false;
      if (wsHeartbeatTimer) {
        clearInterval(wsHeartbeatTimer);
        wsHeartbeatTimer = null;
      }
      updateNetStatus("Reconnecting…", false);
      ws = null;
      if (location.protocol.startsWith("http")) {
        wsReconnectTimer = setTimeout(() => connectWS(), 2200);
      }
    };
    ws.onerror = () => {
      wsConnected = false;
      updateNetStatus("Connection issue — retrying…", false);
    };
    ws.onmessage = (ev) => {
      try {
        handleNetMsg(JSON.parse(ev.data));
      } catch (_) {}
    };
  }

  function updateNetStatus(text, ok) {
    const el = $("netStatus");
    if (el) {
      el.textContent = text;
      el.style.color = ok ? "#4ade80" : "#fbbf24";
    }
  }

  function handleNetMsg(msg) {
    switch (msg.type) {
      case "welcome":
        myNetId = msg.id;
        if (msg.lanIp) {
          $("lanHint").textContent = `Friends on same Wi-Fi open: http://${msg.lanIp}:${msg.port}`;
        }
        break;
      case "rooms":
        renderRoomList(msg.rooms || []);
        break;
      case "error":
        showMpMsg(msg.message, "#f87171");
        if ($("btnCreateRoom")) $("btnCreateRoom").disabled = false;
        if ($("btnJoinCode")) $("btnJoinCode").disabled = false;
        alert(msg.message);
        break;
      case "room_joined":
      case "room_updated":
      case "player_joined":
      case "player_left":
        showMpMsg("");
        if ($("btnCreateRoom")) $("btnCreateRoom").disabled = false;
        if ($("btnJoinCode")) $("btnJoinCode").disabled = false;
        currentRoom = msg.room;
        isHost = currentRoom.hostId === myNetId;
        renderLobby(currentRoom);
        if (msg.type === "player_left" && gameRunning) {
          players.delete(msg.id);
        }
        break;
      case "match_started":
        startMultiplayerMatch(msg.room);
        break;
      case "state": {
        if (!gameRunning || msg.from === myNetId) break;
        let p = players.get(msg.from);
        if (!p) {
          p = createPlayer(msg.from, msg.name || "Agent", msg.charId || "boss", false, msg.team || 0);
          players.set(msg.from, p);
        }
        p.tx = msg.x;
        p.ty = msg.y;
        p.taim = msg.aim;
        if (Math.hypot(msg.x - p.x, msg.y - p.y) > 180) {
          p.x = msg.x;
          p.y = msg.y;
          p.aimAngle = msg.aim;
        }
        p.vx = msg.vx;
        p.vy = msg.vy;
        p.thrusting = msg.th;
        p.fuel = msg.fl;
        p.crouching = msg.cr;
        p.hp = msg.hp;
        p.alive = msg.al;
        p.dualWield = msg.dw;
        p.activeSlot = msg.sl;
        if (p.slots[0] && msg.w0) p.slots[0].id = msg.w0;
        if (p.slots[1] && msg.w1) p.slots[1].id = msg.w1;
        p.kills = msg.k;
        p.deaths = msg.d;
        break;
      }
      case "shoot":
        if (gameRunning && msg.from !== myNetId) {
          spawnProjectile(msg.from, msg.wId, msg.x, msg.y, msg.angle, true);
          playDistSound(msg.wId, msg.x, msg.y);
        }
        break;
      case "throw":
        if (gameRunning && msg.from !== myNetId) {
          spawnGrenade(msg.from, msg.kind, msg.x, msg.y, msg.vx, msg.vy, true);
        }
        break;
      case "hit": {
        if (!gameRunning) break;
        const target = players.get(msg.targetId);
        if (target && target.id === myNetId && target.alive) {
          applyDamage(target, msg.dmg, msg.attackerId, msg.wName || "Gun", true);
        }
        break;
      }
      case "kill":
        if (gameRunning) {
          addKillFeed(`${msg.killerName} ▸ [${msg.weapon}] ▸ ${msg.victimName}`, msg.killerId === myNetId ? "#4ade80" : "#f87171");
          const v = players.get(msg.victimId);
          if (v) {
            v.streak = 0;
            burstParticles(v.x, v.y, 18, "#ef4444", 220);
          }
          if (msg.killerId === myNetId) {
            const me = getLocalPlayer();
            if (me) {
              me.streak = (me.streak || 0) + 1;
              AUDIO.playKill();
              if (me.streak > 0 && me.streak % 3 === 0) {
                AUDIO.playStreak3();
                addKillFeed(`🔥 ${me.name} — ${me.streak} KILL STREAK! 🔥`, "#facc15");
                showBubble(me, `${me.streak}x STREAK!!`, 2.8);
                floatingTexts.push({ x: me.x, y: me.y - 60, text: `🔥 ${me.streak} KILL STREAK!`, color: "#facc15", life: 2.2 });
              }
            }
          }
        }
        break;
      case "pickup":
        if (msg.kind === "weapon") {
          const wd = weaponDrops.find((w) => w.id === msg.id);
          if (wd) {
            wd.available = false;
            wd.respawnTimer = 14;
          }
        } else {
          const it = itemDrops.find((i) => i.id === msg.id);
          if (it) {
            it.available = false;
            it.respawnTimer = 16;
          }
        }
        break;
      case "cattle":
        if (gameRunning && !isHost && Array.isArray(msg.list)) {
          for (const sc of msg.list) {
            const c = cattle.find((x) => x.id === sc.id);
            if (c) {
              c.tx = sc.x;
              c.ty = sc.y;
              if (Math.abs(sc.x - c.x) > 180) c.x = sc.x;
              c.vx = sc.vx;
              c.facing = sc.f;
              c.chargeTimer = sc.ch;
              c.hopY = sc.hy;
              if (sc.bt && !c.bubbleTimer) {
                c.bubbleText = sc.bt;
                c.bubbleTimer = 1.6;
              }
            }
          }
        }
        break;
      case "bot_state":
        if (gameRunning && !isHost && Array.isArray(msg.list)) {
          for (const sb of msg.list) {
            let b = players.get(sb.id);
            if (!b) {
              b = createPlayer(sb.id, sb.n, sb.c, true, sb.tm);
              players.set(sb.id, b);
            }
            b.tx = sb.x;
            b.ty = sb.y;
            b.taim = sb.a;
            if (Math.hypot(sb.x - b.x, sb.y - b.y) > 180) {
              b.x = sb.x;
              b.y = sb.y;
              b.aimAngle = sb.a;
            }
            b.vx = sb.vx;
            b.vy = sb.vy;
            b.hp = sb.hp;
            b.alive = sb.al;
            b.thrusting = sb.th;
            b.kills = sb.k;
            b.deaths = sb.d;
            b.slots[0].id = sb.w;
          }
        }
        break;
      case "match_over":
        endMatch(msg.winnerName);
        break;
    }
  }

  function renderRoomList(rooms) {
    const box = $("roomList");
    if (!box) return;
    if (!rooms.length) {
      box.innerHTML = `<div class="muted-small">No active rooms yet — create one!</div>`;
      return;
    }
    box.innerHTML = rooms
      .map(
        (r) => `
      <div class="room-item">
        <span><b>${r.code}</b> • ${MAPS[r.mapId]?.name || r.mapId} • ${r.playerCount}/8 ${r.started ? "🟢 LIVE" : "🟡 WAIT"}</span>
        <button class="btn-tiny" type="button" data-join="${r.code}">JOIN</button>
      </div>`
      )
      .join("");
    box.querySelectorAll("[data-join]").forEach((btn) => {
      btn.onclick = () => {
        const code = btn.dataset.join;
        showMpMsg(`Joining room ${code}…`, "#fde047");
        connectWS(() => {
          const name = ($("playerName").value || "Inspector").trim().slice(0, 18);
          wsSend({ type: "join_room", code, name, charId: selectedChar });
        });
      };
    });
  }

  function renderLobby(room) {
    $("menuOverlay").classList.add("hidden");
    $("lobbyOverlay").classList.remove("hidden");
    $("lobbyCode").textContent = room.code;
    $("lobbyMap").textContent = `${MAPS[room.mapId]?.name || room.mapId} • ${room.mode.toUpperCase()} • Bots: ${room.botCount}`;
    $("lobbyPlayers").innerHTML = room.players
      .map((p) => {
        const ch = getCharDef(p.charId);
        return `<div class="lobby-player"><b>${p.name}</b> <span class="tag">${ch.name}</span> ${
          p.id === room.hostId ? "👑" : ""
        }</div>`;
      })
      .join("");
    $("btnStartMP").classList.toggle("hidden", room.hostId !== myNetId);
    $("waitingHostMsg").classList.toggle("hidden", room.hostId === myNetId);
  }

  // ===== COMBAT & WEAPONS =====
  function playDistSound(weaponId, x, y) {
    const w = WEAPON_MAP[weaponId];
    if (!w) return;
    const d = dist(cam.x, cam.y, x, y);
    if (d > 1400) return;
    AUDIO.playShot(w.sound, clamp(1 - d / 1350, 0.08, 1));
  }

  function spawnProjectile(ownerId, weaponId, x, y, angle, fromNet = false) {
    const w = WEAPON_MAP[weaponId] || WEAPON_MAP.pistol;
    const owner = players.get(ownerId);
    const ch = owner ? getCharDef(owner.charId) : CHARACTERS[0];
    const spreadMult = ch.spreadMult || 1.0;

    for (let i = 0; i < w.pellets; i++) {
      const a = angle + (Math.random() - 0.5) * w.spread * spreadMult * (owner?.crouching ? 0.65 : 1.0);
      bullets.push({
        ownerId,
        weaponId: w.id,
        weaponName: w.name,
        type: w.type,
        x,
        y,
        vx: Math.cos(a) * w.speed,
        vy: Math.sin(a) * w.speed,
        damage: w.damage,
        splashRadius: w.splashRadius || 0,
        gasRadius: w.gasRadius || 0,
        life: w.range / w.speed,
        color:
          w.type === "plasma"
            ? "#67e8f9"
            : w.type === "flame"
            ? Math.random() > 0.5
              ? "#f97316"
              : "#facc15"
            : w.type === "gas"
            ? "#84cc16"
            : "#fef08a",
        radius: w.type === "flame" ? 9 : w.type === "rocket" ? 6 : w.type === "gas" ? 6 : w.type === "plasma" ? 4.5 : 3,
        fromNet,
      });
    }

    // Muzzle flash & brass shell casing ejection!
    if (w.type === "bullet") {
      muzzleFlashes.push({
        x,
        y,
        angle,
        scale: w.cat === "Shotgun" || w.id === "sniper" ? 1.55 : w.id === "minigun" || w.id === "ak47" ? 1.2 : 0.9,
        life: 0.055,
      });
      const backX = x - Math.cos(angle) * Math.min(24, w.length * 0.65);
      const backY = y - Math.sin(angle) * Math.min(24, w.length * 0.65);
      const side = Math.cos(angle) >= 0 ? -1 : 1;
      casings.push({
        x: backX,
        y: backY,
        vx: Math.cos(angle + Math.PI) * rand(45, 95) + rand(-25, 25),
        vy: rand(-150, -80),
        rot: Math.random() * Math.PI * 2,
        vrot: side * rand(10, 22),
        color: w.cat === "Shotgun" ? "#dc2626" : "#facc15",
        len: w.cat === "Shotgun" ? 6.5 : 4.5,
        life: 1.6,
      });
      if (casings.length > 30) casings.shift();
    }
    burstParticles(
      x,
      y,
      w.type === "flame" ? 2 : 4,
      w.type === "plasma" ? "#22d3ee" : "#fde047",
      w.type === "rocket" ? 130 : 90
    );
  }

  function firePlayer(p, skipNet = false) {
    if (!p.alive || p.fireCooldown > 0) return;
    const slot = p.slots[p.activeSlot];
    if (!slot || slot.reloadTimer > 0) return;
    const w = WEAPON_MAP[slot.id];
    if (!w) return;
    if (slot.ammo <= 0) {
      startReload(p, slot);
      return;
    }

    slot.ammo--;
    p.fireCooldown = w.fireRate;
    p.recoil = Math.min(8, w.recoil);

    const muzzleX = p.x + Math.cos(p.aimAngle) * (w.length + 6);
    const muzzleY = p.y - 2 + (p.crouching ? 10 : 0) + Math.sin(p.aimAngle) * (w.length + 6);

    spawnProjectile(p.id, w.id, muzzleX, muzzleY, p.aimAngle, false);
    if (!skipNet && !isSolo && p.id === myNetId) {
      wsSend({ type: "shoot", wId: w.id, x: muzzleX, y: muzzleY, angle: p.aimAngle });
    }

    // Recoil kickback for big guns!
    if (w.recoil >= 6 && !p.onGround) {
      p.vx -= Math.cos(p.aimAngle) * w.recoil * 18;
      p.vy -= Math.sin(p.aimAngle) * w.recoil * 12;
    }

    // Dual-wield fires off-hand gun too!
    if (p.dualWield) {
      const other = p.slots[p.activeSlot === 0 ? 1 : 0];
      if (other && other.ammo > 0 && other.reloadTimer <= 0 && WEAPON_MAP[other.id]?.dual) {
        other.ammo--;
        const mx2 = p.x + Math.cos(p.aimAngle + 0.07) * (WEAPON_MAP[other.id].length + 4);
        const my2 = p.y + 4 + (p.crouching ? 10 : 0) + Math.sin(p.aimAngle + 0.07) * (WEAPON_MAP[other.id].length + 4);
        spawnProjectile(p.id, other.id, mx2, my2, p.aimAngle + 0.04, false);
        if (!skipNet && !isSolo && p.id === myNetId) {
          wsSend({ type: "shoot", wId: other.id, x: mx2, y: my2, angle: p.aimAngle + 0.04 });
        }
        if (other.ammo <= 0) startReload(p, other);
      }
    }

    if (p.id === myNetId) {
      AUDIO.playShot(w.sound, 1.0);
      cam.shake = Math.max(cam.shake, Math.min(9, w.recoil * 0.9));
    } else {
      playDistSound(w.id, p.x, p.y);
    }

    if (slot.ammo <= 0) startReload(p, slot);
  }

  function startReload(p, slot) {
    if (!slot || slot.reloadTimer > 0 || slot.reserve <= 0) return;
    const w = WEAPON_MAP[slot.id];
    if (slot.ammo >= w.magSize) return;
    slot.reloadTimer = w.reloadTime * getCharDef(p.charId).reloadMult;
    if (p.id === myNetId) AUDIO.playReload();
  }

  function performMelee(p) {
    if (!p.alive || p.meleeCooldown > 0) return;
    p.meleeCooldown = 0.48;
    p.meleeTimer = 0.16;
    if (p.id === myNetId) AUDIO.playMelee();
    const reach = 58;
    const dmg = 55 * getCharDef(p.charId).meleeMult;
    for (const target of players.values()) {
      if (target.id === p.id || !target.alive) continue;
      if (selectedMode === "tdm" && target.team === p.team) continue;
      if (dist(p.x, p.y, target.x, target.y) <= reach) {
        applyDamage(target, dmg, p.id, "Machete");
        target.vx += Math.cos(p.aimAngle) * 320;
        target.vy -= 180;
        burstParticles(target.x, target.y, 10, "#fde047", 180);
      }
    }
    // Can even playfully swat a cow/buffalo to startle it!
    for (const c of cattle) {
      if (dist(p.x, p.y, c.x, c.y - 22) <= reach + 24) {
        startleCattle(c, p.x);
      }
    }
  }

  function spawnGrenade(ownerId, kind, x, y, vx, vy, fromNet = false) {
    grenades.push({
      ownerId,
      kind, // "frag" | "proxy" | "gas"
      x,
      y,
      vx,
      vy,
      fuse: kind === "proxy" ? 12.0 : 2.1,
      armed: false,
      stuck: false,
      fromNet,
    });
  }

  function throwGrenade(p) {
    if (!p.alive || p.grenades <= 0) return;
    p.grenades--;
    const vx = Math.cos(p.aimAngle) * 560 + p.vx * 0.3;
    const vy = Math.sin(p.aimAngle) * 520 - 110;
    spawnGrenade(p.id, p.throwableType || "frag", p.x, p.y - 10, vx, vy, false);
    if (!isSolo && p.id === myNetId) {
      wsSend({ type: "throw", kind: p.throwableType || "frag", x: p.x, y: p.y - 10, vx, vy });
    }
    if (p.id === myNetId && Math.random() < 0.35) showBubble(p, "Bhago, grenade!", 1.5);
  }

  function explode(x, y, radius, maxDmg, ownerId, weaponName) {
    const dCam = dist(cam.x, cam.y, x, y);
    if (dCam < 1600) {
      AUDIO.playExplosion(clamp(1 - dCam / 1600, 0.15, 1));
      cam.shake = Math.max(cam.shake, clamp(16 - dCam / 85, 3, 18));
    }
    // Fireball particles
    burstParticles(x, y, 26, "#f97316", 310);
    burstParticles(x, y, 16, "#facc15", 210);
    burstParticles(x, y, 14, "#374151", 160);

    for (const p of players.values()) {
      if (!p.alive) continue;
      const d = dist(x, y, p.x, p.y);
      if (d < radius) {
        const pct = 1 - d / radius;
        const dmg = maxDmg * (0.28 + 0.72 * pct);
        const angle = Math.atan2(p.y - y, p.x - x);
        p.vx += Math.cos(angle) * 440 * pct;
        p.vy += Math.sin(angle) * 440 * pct - 140;
        if (p.id === ownerId) {
          applyDamage(p, dmg * 0.45, ownerId, weaponName);
        } else if (!(selectedMode === "tdm" && players.get(ownerId)?.team === p.team)) {
          applyDamage(p, dmg, ownerId, weaponName);
        }
      }
    }

    // Startle nearby cows & buffalos into hilarious bounce!
    for (const c of cattle) {
      const d = dist(x, y, c.x, c.y - 20);
      if (d < radius + 90) {
        c.hopVy = Math.max(c.hopVy, 290);
        startleCattle(c, x);
      }
    }
  }

  function applyDamage(target, amount, attackerId, weaponName, fromNet = false) {
    if (!target.alive) return;
    const dmg = Math.max(1, Math.round(amount));
    if (!isSolo && !fromNet && !target.isBot && target.id !== myNetId && attackerId === myNetId) {
      wsSend({ type: "hit", targetId: target.id, dmg, attackerId, wName: weaponName });
    }
    target.lastAttackerId = attackerId;
    target.hitFlash = 0.11;
    target.regenDelay = 4.2;

    if (attackerId === myNetId && target.id !== myNetId) {
      hitMarkerTimer = 0.14;
      AUDIO.playHit();
    }

    // Armor absorbs 55% first
    let rem = dmg;
    if (target.armor > 0) {
      const abs = Math.min(target.armor, Math.round(dmg * 0.55));
      target.armor -= abs;
      rem -= abs;
    }
    target.hp -= rem;
    floatingTexts.push({ x: target.x + rand(-10, 10), y: target.y - 34, text: `-${dmg}`, color: "#fca5a5", life: 0.7 });

    if (target.hp <= 0) {
      target.hp = 0;
      target.alive = false;
      target.respawnTimer = 3.0;
      target.deaths++;
      target.streak = 0;
      if (target.id === myNetId) {
        AUDIO.updateJetpack(false);
        AUDIO.playDeath();
      }
      burstParticles(target.x, target.y, 24, "#ef4444", 260);
      burstParticles(target.x, target.y, 12, "#fde047", 170);

      const killer = players.get(attackerId);
      if (killer && killer.id !== target.id) {
        killer.kills++;
        const creditStreakLocally = isSolo || target.isBot;
        if (creditStreakLocally) {
          killer.streak = (killer.streak || 0) + 1;
        }
        if (killer.id === myNetId && creditStreakLocally) {
          AUDIO.playKill();
          showBubble(killer, randomQuote(killer.charId), 2.1);
          if (killer.streak > 0 && killer.streak % 3 === 0) {
            AUDIO.playStreak3();
            addKillFeed(`🔥 ${killer.name} — ${killer.streak} KILL STREAK! 🔥`, "#facc15");
            showBubble(killer, `${killer.streak}x STREAK!!`, 2.8);
            floatingTexts.push({ x: killer.x, y: killer.y - 60, text: `🔥 ${killer.streak} KILL STREAK!`, color: "#facc15", life: 2.2 });
          }
        }
        addKillFeed(`${killer.name} ▸ [${weaponName}] ▸ ${target.name}`, killer.id === myNetId ? "#4ade80" : "#f87171");
        if (!isSolo && (target.id === myNetId || (target.isBot && isHost))) {
          wsSend({
            type: "kill",
            killerId: killer.id,
            killerName: killer.name,
            victimName: target.name,
            victimId: target.id,
            weapon: weaponName,
          });
        }
        if (killer.kills >= selectedScoreLimit && !matchEnded) {
          endMatch(killer.name);
          if (!isSolo) wsSend({ type: "match_over", winnerName: killer.name });
        }
      } else {
        addKillFeed(`${target.name} blew up 💥`, "#fbbf24");
      }
    }
  }

  function respawnPlayer(p) {
    const ch = getCharDef(p.charId);
    const sp = map.spawns[Math.floor(Math.random() * map.spawns.length)] || { x: 400, y: 800 };
    p.x = sp.x + rand(-24, 24);
    p.y = sp.y;
    p.vx = 0;
    p.vy = 0;
    p.hp = ch.maxHp;
    p.armor = ch.startArmor;
    p.fuel = p.maxFuel;
    p.alive = true;
    p.streak = 0;
    p.grenades = Math.max(p.grenades, ch.startGrenades);
    const lo = LOADOUTS.find((l) => l.id === selectedLoadout) || LOADOUTS[0];
    if (!p.isBot) {
      p.slots = [makeGunSlot(lo.primary), makeGunSlot(lo.secondary)];
      p.dualWield = lo.primary === lo.secondary && WEAPON_MAP[lo.primary].dual;
    } else {
      const s = p.slots[0];
      s.ammo = WEAPON_MAP[s.id].magSize;
      s.reserve = WEAPON_MAP[s.id].reserve;
    }
    showBubble(p, randomQuote(p.charId), 1.8);
  }

  function showBubble(p, text, dur = 1.8) {
    p.bubbleText = text;
    p.bubbleTimer = dur;
  }

  function addKillFeed(text, color = "#f8fafc") {
    killFeed.unshift({ text, color, timer: 5.5 });
    if (killFeed.length > 5) killFeed.pop();
    killFeedDirty = true;
  }

  function burstParticles(x, y, count, color, speed) {
    const cap = Math.min(count, Math.max(0, 90 - particles.length));
    for (let i = 0; i < cap; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(speed * 0.25, speed);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: rand(2.5, 6),
        color,
        life: rand(0.22, 0.58),
        maxLife: 0.58,
      });
    }
  }

  function startleCattle(c, threatX) {
    c.chargeTimer = c.kind === "buffalo" ? 2.6 : 1.9;
    c.facing = c.x >= threatX ? 1 : -1;
    c.vx = c.facing * (c.kind === "buffalo" ? 215 : 175);
    c.hopVy = Math.max(c.hopVy, 175);
    c.bubbleText = c.kind === "buffalo" ? "HRRRMOO! 💨" : "MOOOO! 🐄";
    c.bubbleTimer = 1.7;
    if (c.mooCooldown <= 0.3) {
      const d = dist(cam.x, cam.y, c.x, c.y);
      if (d < 1200) AUDIO.playCattle(c.kind, clamp(1 - d / 1200, 0.15, 0.9));
      c.mooCooldown = 2.4;
    }
  }

  function endMatch(winnerName) {
    matchEnded = true;
    AUDIO.updateJetpack(false);
    AUDIO.playWinner();
    const list = Array.from(players.values()).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
    $("winnerTitle").textContent = `🏆 WINNER: ${winnerName.toUpperCase()}! 🏆`;
    const wv = $("winnerVideo");
    if (wv) {
      if (location.protocol === "file:") wv.src = "public/intro.mp4";
      wv.muted = true;
      wv.currentTime = 0;
      wv.play().catch(() => {});
    }
    $("finalBoard").innerHTML = list
      .map(
        (p, i) => `
      <div class="score-row ${p.id === myNetId ? "me" : ""}">
        <span>#${i + 1} ${p.name} ${i === 0 ? "👑 WINNER" : ""} <small>(${getCharDef(p.charId).name})</small></span>
        <span>${p.kills} K / ${p.deaths} D</span>
      </div>`
      )
      .join("");
    $("gameOverOverlay").classList.remove("hidden");
  }

  // ===== PICKUPS =====
  function tryPickup(p) {
    if (!p.alive) return;
    // Weapon drop near feet
    for (const wd of weaponDrops) {
      if (!wd.available) continue;
      if (dist(p.x, p.y, wd.x, wd.y) < 48) {
        const slot = p.slots[p.activeSlot];
        const prev = slot.id;
        p.slots[p.activeSlot] = makeGunSlot(wd.weaponId);
        wd.available = false;
        wd.respawnTimer = 13;
        // Enable dual-wield automatically if both slots are dual-wieldable!
        if (WEAPON_MAP[p.slots[0].id]?.dual && WEAPON_MAP[p.slots[1].id]?.dual) {
          p.dualWield = true;
        } else {
          p.dualWield = false;
        }
        if (p.id === myNetId) {
          AUDIO.playPickup();
          floatingTexts.push({ x: p.x, y: p.y - 46, text: `Picked ${WEAPON_MAP[wd.weaponId].name}!`, color: "#38bdf8", life: 1.2 });
        }
        if (!isSolo) wsSend({ type: "pickup", kind: "weapon", id: wd.id });
        // Leave old gun? Simple respawn keeps map fresh
        void prev;
        break;
      }
    }
  }

  // ===== PHYSICS STEP =====
  function moveWithCollisions(p, dt) {
    const hw = p.w / 2;
    const hh = p.h / 2;

    // Horizontal
    p.x += p.vx * dt;
    for (const pl of map.platforms) {
      if (rectHit(p.x - hw, p.y - hh, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
        if (p.vx > 0) p.x = pl.x - hw;
        else if (p.vx < 0) p.x = pl.x + pl.w + hw;
        p.vx = 0;
      }
    }

    // Vertical
    p.y += p.vy * dt;
    p.onGround = false;
    for (const pl of map.platforms) {
      if (rectHit(p.x - hw, p.y - hh, p.w, p.h, pl.x, pl.y, pl.w, pl.h)) {
        if (p.vy > 0) {
          p.y = pl.y - hh;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = pl.y + pl.h + hh;
          p.vy = 0;
        }
      }
    }

    p.x = clamp(p.x, 48, map.width - 48);
    p.y = clamp(p.y, 50, map.height - 30);
  }

  function updateLocalInput(p, dt) {
    if (!p || !p.alive || matchEnded) {
      AUDIO.updateJetpack(false);
      return;
    }
    const ch = getCharDef(p.charId);
    const activeW = WEAPON_MAP[p.slots[p.activeSlot]?.id];
    const moveMult = ch.speedMult * (activeW?.slowMult || 1.0) * (p.crouching ? 0.6 : 1.0);

    let mx = 0;
    let boost = false;
    p.crouching = !!(keys["KeyS"] || keys["ArrowDown"] || keys["KeyC"]);

    if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;
    if (keys["KeyW"] || keys["ArrowUp"] || keys["Space"]) boost = true;

    // Mobile left joystick + dedicated Jetpack boost button
    if (touchMove.active) {
      mx = clamp(touchMove.dx / 40, -1, 1);
      if (touchMove.dy < -24) boost = true;
      if (touchMove.dy > 32) p.crouching = true;
    }
    if (touchBoostBtn) boost = true;

    const accel = p.onGround ? 14 : 6.5;
    p.vx += (mx * MOVE_SPEED * moveMult - p.vx) * Math.min(1, accel * dt);

    // Jetpack / Jump! (smooth controllable hover with upward speed cap!)
    if (boost && p.fuel > 0) {
      if (p.onGround) {
        p.vy = -290;
        p.onGround = false;
      }
      p.vy = Math.max(MAX_RISE, p.vy - JETPACK_THRUST * dt);
      p.fuel = Math.max(0, p.fuel - 28 * dt);
      p.thrusting = true;
      AUDIO.updateJetpack(true);
      if (Math.random() < 0.7) {
        particles.push({
          x: p.x + rand(-5, 5),
          y: p.y + 18,
          vx: p.vx * 0.2 + rand(-30, 30),
          vy: rand(60, 140),
          r: rand(3, 6),
          color: Math.random() > 0.4 ? "#fb923c" : "#fef08a",
          life: 0.25,
          maxLife: 0.25,
        });
      }
    } else {
      p.thrusting = false;
      AUDIO.updateJetpack(false);
      p.fuel = Math.min(p.maxFuel, p.fuel + (p.onGround ? 44 : 16) * dt);
    }

    // Aiming (Touch Right Stick NEVER falls back to mouse=(0,0) on phones!)
    if (isTouch) {
      if (touchAim.active && Math.hypot(touchAim.dx, touchAim.dy) > 6) {
        p.aimAngle = Math.atan2(touchAim.dy, touchAim.dx);
        if (touchAim.firing) firePlayer(p);
      } else if (touchMove.active && Math.abs(touchMove.dx) > 14 && !touchAim.active) {
        // Face movement direction smoothly when not actively aiming
        p.aimAngle = touchMove.dx >= 0 ? 0 : Math.PI;
      }
    } else if (touchAim.active && Math.hypot(touchAim.dx, touchAim.dy) > 6) {
      p.aimAngle = Math.atan2(touchAim.dy, touchAim.dx);
      if (touchAim.firing) firePlayer(p);
    } else {
      const worldX = (mouse.x - canvas.width / 2) / cam.zoom + cam.x;
      const worldY = (mouse.y - canvas.height / 2) / cam.zoom + cam.y;
      mouse.worldX = worldX;
      mouse.worldY = worldY;
      p.aimAngle = Math.atan2(worldY - p.y, worldX - p.x);
      if (mouse.down && !armoryOpen) firePlayer(p);
    }
  }

  function updateBotAI(b, dt) {
    if (!b.alive || !isHost || matchEnded) return;
    b.aiTimer -= dt;
    b.aiGrenadeCd -= dt;

    // Pick closest living enemy
    let target = null;
    let bestD = 9999;
    for (const o of players.values()) {
      if (o.id === b.id || !o.alive) continue;
      if (selectedMode === "tdm" && o.team === b.team) continue;
      const d = dist(b.x, b.y, o.x, o.y);
      if (d < bestD) {
        bestD = d;
        target = o;
      }
    }

    if (b.aiTimer <= 0) {
      b.aiTimer = rand(0.9, 2.1);
      b.aiStrafe = Math.random() > 0.5 ? 1 : -1;
      b.aiJumpTimer = rand(0.3, 1.1);
    }

    b.thrusting = false;
    if (target) {
      const dx = target.x - b.x;
      const dy = target.y - b.y;
      b.aimAngle = Math.atan2(dy, dx) + Math.sin(timeNow * 4 + b.x) * 0.08;

      const wantMove = bestD > 360 ? Math.sign(dx) : bestD < 150 ? -Math.sign(dx) : b.aiStrafe;
      b.vx += (wantMove * 215 - b.vx) * Math.min(1, 6 * dt);

      if ((dy < -65 || b.aiJumpTimer > 0) && b.fuel > 22) {
        b.aiJumpTimer -= dt;
        b.vy -= JETPACK_THRUST * 0.72 * dt;
        b.fuel = Math.max(0, b.fuel - 28 * dt);
        b.thrusting = true;
      } else {
        b.fuel = Math.min(b.maxFuel, b.fuel + 35 * dt);
      }

      if (bestD < 720 && Math.random() < 0.09) {
        firePlayer(b, false);
      }
      if (bestD < 480 && bestD > 160 && b.aiGrenadeCd <= 0 && b.grenades > 0) {
        b.aiGrenadeCd = rand(7, 13);
        throwGrenade(b);
      }
    } else {
      b.fuel = Math.min(b.maxFuel, b.fuel + 35 * dt);
    }

    // Occasionally pick up nearby medkit/weapon
    if (b.hp < b.maxHp * 0.65) {
      for (const it of itemDrops) {
        if (it.available && it.kind === "medkit" && dist(b.x, b.y, it.x, it.y) < 160) {
          b.vx += Math.sign(it.x - b.x) * 300 * dt;
        }
      }
    }
  }

  function updateCattle(dt) {
    for (const c of cattle) {
      if (c.mooCooldown > 0) c.mooCooldown -= dt;
      if (c.bubbleTimer > 0) c.bubbleTimer -= dt;
      if (c.bumpCd > 0) c.bumpCd -= dt;

      // Hop physics
      if (c.hopY > 0 || c.hopVy > 0) {
        c.hopY += c.hopVy * dt;
        c.hopVy -= 980 * dt;
        if (c.hopY < 0) {
          c.hopY = 0;
          c.hopVy = 0;
        }
      }

      if (!isHost && !isSolo) {
        if (c.tx !== undefined) {
          c.x += (c.tx - c.x) * Math.min(1, 10 * dt);
        }
        continue;
      }

      if (c.chargeTimer > 0) {
        c.chargeTimer -= dt;
        c.x += c.vx * dt;
        if (Math.random() < 0.35) {
          particles.push({
            x: c.x - c.facing * 24,
            y: c.y - 4,
            vx: -c.facing * rand(30, 80),
            vy: rand(-45, -10),
            r: rand(4, 8),
            color: "#d6b88e",
            life: 0.35,
            maxLife: 0.35,
          });
        }
        // Bounce off bounds
        if (c.x <= c.minX + 20) {
          c.x = c.minX + 20;
          c.facing = 1;
          c.vx = Math.abs(c.vx);
        } else if (c.x >= c.maxX - 20) {
          c.x = c.maxX - 20;
          c.facing = -1;
          c.vx = -Math.abs(c.vx);
        }
        // Knock back players during hilarious stampede!
        if (c.bumpCd <= 0) {
          for (const p of players.values()) {
            if (!p.alive) continue;
            if (Math.abs(p.x - c.x) < 42 && Math.abs(p.y - (c.y - 22)) < 36) {
              p.vx += c.facing * 420;
              p.vy = -360;
              c.bumpCd = 0.7;
              showBubble(p, c.kind === "buffalo" ? "Arey bhens aa gayi!" : "Arey gaay bhai!", 1.5);
              floatingTexts.push({ x: p.x, y: p.y - 40, text: "BOING! 🐄", color: "#fde047", life: 0.9 });
            }
          }
        }
      } else {
        // Peaceful grazing wander!
        if (c.waitTimer > 0) {
          c.waitTimer -= dt;
          c.vx = 0;
          if (c.waitTimer <= 0) {
            c.facing = Math.random() > 0.5 ? 1 : -1;
            if (Math.random() < 0.25 && c.mooCooldown <= 0) {
              c.bubbleText = c.kind === "buffalo" ? "Bhains chill hai" : "Moo~";
              c.bubbleTimer = 1.6;
              const d = dist(cam.x, cam.y, c.x, c.y);
              if (d < 850) AUDIO.playCattle(c.kind, clamp(0.65 - d / 1100, 0.08, 0.6));
              c.mooCooldown = rand(6, 12);
            }
          }
        } else {
          const speed = c.kind === "buffalo" ? 26 : 32;
          c.vx = c.facing * speed;
          c.x += c.vx * dt;
          if (c.x <= c.minX + 18) {
            c.x = c.minX + 18;
            c.facing = 1;
            c.waitTimer = rand(1.4, 3.6);
          } else if (c.x >= c.maxX - 18) {
            c.x = c.maxX - 18;
            c.facing = -1;
            c.waitTimer = rand(1.4, 3.6);
          } else if (Math.random() < 0.004) {
            c.waitTimer = rand(1.5, 4.0);
          }
        }
      }
    }
  }

  function update(dt) {
    timeNow += dt;
    if (hitMarkerTimer > 0) hitMarkerTimer -= dt;
    if (cam.shake > 0) cam.shake = Math.max(0, cam.shake - 34 * dt);

    // Match timer
    if (!matchEnded) {
      matchTimer -= dt;
      if (matchTimer <= 0) {
        matchTimer = 0;
        const top = Array.from(players.values()).sort((a, b) => b.kills - a.kills)[0];
        endMatch(top ? top.name : "Draw");
      }
    }

    // Parallax clouds
    for (const cl of clouds) {
      cl.x += cl.speed * dt;
      if (cl.x > map.width + 200) cl.x = -200;
    }

    // Weapon & item spawn timers
    for (const wd of weaponDrops) {
      if (!wd.available) {
        wd.respawnTimer -= dt;
        if (wd.respawnTimer <= 0) wd.available = true;
      }
    }
    for (const it of itemDrops) {
      if (!it.available) {
        it.respawnTimer -= dt;
        if (it.respawnTimer <= 0) it.available = true;
      } else {
        for (const p of players.values()) {
          if (!p.alive) continue;
          if (dist(p.x, p.y, it.x, it.y) < 34) {
            if (it.kind === "medkit" && p.hp < p.maxHp) {
              p.hp = Math.min(p.maxHp, p.hp + 55);
            } else if (it.kind === "armor" && p.armor < 60) {
              p.armor = Math.min(60, p.armor + 40);
            } else if (it.kind === "grenades") {
              p.grenades = Math.min(8, p.grenades + 3);
            } else if (it.kind === "fuel") {
              p.fuel = p.maxFuel;
            } else {
              continue;
            }
            it.available = false;
            it.respawnTimer = 16;
            if (p.id === myNetId) AUDIO.playPickup();
            if (!isSolo) wsSend({ type: "pickup", kind: "item", id: it.id });
            break;
          }
        }
      }
    }

    // Update players
    for (const p of players.values()) {
      if (p.hitFlash > 0) p.hitFlash -= dt;
      if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - 28 * dt);
      if (p.fireCooldown > 0) p.fireCooldown -= dt;
      if (p.meleeTimer > 0) p.meleeTimer -= dt;
      if (p.meleeCooldown > 0) p.meleeCooldown -= dt;
      if (p.bubbleTimer > 0) p.bubbleTimer -= dt;

      if (!p.alive) {
        if (p.id === myNetId || (p.isBot && isHost)) {
          p.respawnTimer -= dt;
          if (p.respawnTimer <= 0) respawnPlayer(p);
        }
        continue;
      }

      // Reload timers
      for (const slot of p.slots) {
        if (slot.reloadTimer > 0) {
          slot.reloadTimer -= dt;
          if (slot.reloadTimer <= 0) {
            const w = WEAPON_MAP[slot.id];
            const need = w.magSize - slot.ammo;
            const take = Math.min(need, slot.reserve);
            slot.ammo += take;
            slot.reserve -= take;
          }
        }
      }

      // Slow health regen after staying out of fire
      if (p.regenDelay > 0) p.regenDelay -= dt;
      else if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 6 * dt);

      if (p.id === myNetId) {
        updateLocalInput(p, dt);
        p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
        moveWithCollisions(p, dt);
      } else if (p.isBot && isHost) {
        updateBotAI(p, dt);
        p.vy = Math.min(MAX_FALL, p.vy + GRAVITY * dt);
        moveWithCollisions(p, dt);
      } else if (p.tx !== undefined) {
        // Smooth remote player/bot interpolation (eliminates choppy/laggy jumps!)
        const k = Math.min(1, 14 * dt);
        p.x += (p.tx - p.x) * k;
        p.y += (p.ty - p.y) * k;
        if (p.taim !== undefined) {
          let da = p.taim - p.aimAngle;
          while (da > Math.PI) da -= Math.PI * 2;
          while (da < -Math.PI) da += Math.PI * 2;
          p.aimAngle += da * k;
        }
      }
    }

    // Cattle
    updateCattle(dt);

    // Bullets
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.type === "rocket" && Math.random() < 0.7) {
        particles.push({ x: b.x, y: b.y, vx: rand(-20, 20), vy: rand(-20, 20), r: 5, color: "#cbd5e1", life: 0.35, maxLife: 0.35 });
      }
      if (b.type === "gas") b.vy += 420 * dt;

      let hitWall = false;
      for (const pl of map.platforms) {
        if (b.x > pl.x && b.x < pl.x + pl.w && b.y > pl.y && b.y < pl.y + pl.h) {
          hitWall = true;
          break;
        }
      }

      // Check cattle (invincible comic cover!)
      let hitCow = false;
      if (b.type !== "flame") {
        for (const c of cattle) {
          if (Math.abs(b.x - c.x) < 28 && b.y > c.y - 44 - c.hopY && b.y < c.y - c.hopY) {
            hitCow = true;
            burstParticles(b.x, b.y, 4, "#fde68a", 95);
            if (isHost || isSolo) startleCattle(c, b.x);
            break;
          }
        }
      }

      let hitPlayer = false;
      if (!hitWall && !hitCow) {
        for (const p of players.values()) {
          if (!p.alive || p.id === b.ownerId) continue;
          if (selectedMode === "tdm" && players.get(b.ownerId)?.team === p.team) continue;
          if (Math.abs(b.x - p.x) < p.w / 2 + b.radius && Math.abs(b.y - (p.y + (p.crouching ? 5 : 0))) < p.h / 2 + b.radius) {
            hitPlayer = true;
            if (!b.fromNet && b.type !== "rocket" && b.type !== "gas") {
              applyDamage(p, b.damage, b.ownerId, b.weaponName);
              burstParticles(b.x, b.y, 4, b.type === "plasma" ? "#67e8f9" : "#fca5a5", 110);
            }
            break;
          }
        }
      }

      if (hitWall || hitCow || hitPlayer || b.life <= 0) {
        if (b.type === "rocket") {
          explode(b.x, b.y, b.splashRadius || 115, b.damage, b.ownerId, b.weaponName);
        } else if (b.type === "gas") {
          gasClouds.push({ x: b.x, y: b.y, r: b.gasRadius || 100, life: 6.5, ownerId: b.ownerId });
        } else if (hitWall) {
          burstParticles(b.x, b.y, 3, "#e2e8f0", 80);
        }
        bullets.splice(i, 1);
      }
    }

    // Grenades / Mines / Gas Bombs
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i];
      if (!g.stuck) {
        g.vy += GRAVITY * 0.85 * dt;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        for (const pl of map.platforms) {
          if (g.x + 6 > pl.x && g.x - 6 < pl.x + pl.w && g.y + 6 > pl.y && g.y - 6 < pl.y + pl.h) {
            if (g.kind === "proxy") {
              g.stuck = true;
              g.armed = true;
              g.vx = 0;
              g.vy = 0;
            } else {
              if (Math.abs(g.y - pl.y) < 16 || Math.abs(g.y - (pl.y + pl.h)) < 16) {
                g.vy = -g.vy * 0.45;
                g.vx *= 0.72;
                g.y = g.vy < 0 ? pl.y - 6 : pl.y + pl.h + 6;
              } else {
                g.vx = -g.vx * 0.5;
              }
            }
            break;
          }
        }
      }
      g.fuse -= dt;
      let trigger = g.fuse <= 0;
      if (g.kind === "proxy" && g.armed) {
        for (const p of players.values()) {
          if (p.alive && p.id !== g.ownerId && dist(g.x, g.y, p.x, p.y) < 62) {
            trigger = true;
            break;
          }
        }
      }
      if (trigger) {
        if (g.kind === "gas") {
          gasClouds.push({ x: g.x, y: g.y, r: 120, life: 7.0, ownerId: g.ownerId });
          burstParticles(g.x, g.y, 16, "#84cc16", 150);
        } else {
          explode(g.x, g.y, 135, 110, g.ownerId, g.kind === "proxy" ? "Proxy Mine" : "Grenade");
        }
        grenades.splice(i, 1);
      }
    }

    // Gas clouds
    for (let i = gasClouds.length - 1; i >= 0; i--) {
      const gc = gasClouds[i];
      gc.life -= dt;
      for (const p of players.values()) {
        if (!p.alive) continue;
        if (dist(p.x, p.y, gc.x, gc.y) < gc.r) {
          if (Math.random() < 0.08) applyDamage(p, 5, gc.ownerId, "Toxic Gas");
        }
      }
      if (gc.life <= 0) gasClouds.splice(i, 1);
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    // Muzzle flashes
    for (let i = muzzleFlashes.length - 1; i >= 0; i--) {
      muzzleFlashes[i].life -= dt;
      if (muzzleFlashes[i].life <= 0) muzzleFlashes.splice(i, 1);
    }

    // Spinning brass shell casings with gravity & bounce
    for (let i = casings.length - 1; i >= 0; i--) {
      const sc = casings[i];
      sc.vy += 680 * dt;
      sc.x += sc.vx * dt;
      sc.y += sc.vy * dt;
      sc.rot += sc.vrot * dt;
      for (const pl of map.platforms) {
        if (sc.x > pl.x && sc.x < pl.x + pl.w && sc.y > pl.y && sc.y < pl.y + 18 && sc.vy > 0) {
          sc.y = pl.y;
          sc.vy = -sc.vy * 0.35;
          sc.vx *= 0.6;
          sc.vrot *= 0.5;
          break;
        }
      }
      sc.life -= dt;
      if (sc.life <= 0) casings.splice(i, 1);
    }

    // Floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 36 * dt;
      ft.life -= dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    // Kill feed decay
    for (let i = killFeed.length - 1; i >= 0; i--) {
      killFeed[i].timer -= dt;
      if (killFeed[i].timer <= 0) {
        killFeed.splice(i, 1);
        killFeedDirty = true;
      }
    }

    // Camera tracking with smooth zoom (combines manual 1x/2x/3x/4x/6x scope + sniper bonus!)
    const local = getLocalPlayer();
    if (local) {
      const w = WEAPON_MAP[local.slots[local.activeSlot]?.id];
      const scopeLvl = SCOPE_LEVELS[scopeIndex] || 1;
      const manualZoom = SCOPE_ZOOM[scopeLvl] || 1.0;
      const gunBonus = scopeLvl === 1 && w?.zoom ? 1 / w.zoom : 1.0;
      const targetZoom = clamp(manualZoom * gunBonus * (canvas.width < 800 ? 0.86 : 1.0), 0.32, 1.05);
      cam.zoom += (targetZoom - cam.zoom) * Math.min(1, 6 * dt);
      const lookScale = 1 + (scopeLvl - 1) * 0.42;
      const lookX = Math.cos(local.aimAngle) * 75 * lookScale;
      const lookY = Math.sin(local.aimAngle) * 45 * lookScale;
      cam.x += (local.x + lookX - cam.x) * Math.min(1, 7.5 * dt);
      cam.y += (local.y + lookY - cam.y) * Math.min(1, 7.5 * dt);
    }

    // Network sync (tuned rates for buttery low-lag mobile multiplayer!)
    if (!isSolo && wsConnected) {
      if (local && timeNow - lastNetSend > 0.07) {
        lastNetSend = timeNow;
        wsSend({
          type: "state",
          name: local.name,
          charId: local.charId,
          team: local.team,
          x: Math.round(local.x),
          y: Math.round(local.y),
          vx: Math.round(local.vx),
          vy: Math.round(local.vy),
          aim: Number(local.aimAngle.toFixed(2)),
          th: local.thrusting,
          fl: Math.round(local.fuel),
          cr: local.crouching,
          hp: Math.round(local.hp),
          al: local.alive,
          dw: local.dualWield,
          sl: local.activeSlot,
          w0: local.slots[0]?.id,
          w1: local.slots[1]?.id,
          k: local.kills,
          d: local.deaths,
        });
      }
      if (isHost && timeNow - lastHostSync > 0.18) {
        lastHostSync = timeNow;
        wsSend({
          type: "cattle",
          list: cattle.map((c) => ({
            id: c.id,
            x: Math.round(c.x),
            y: Math.round(c.y),
            vx: Math.round(c.vx),
            f: c.facing,
            ch: Number(c.chargeTimer.toFixed(1)),
            hy: Math.round(c.hopY),
            bt: c.bubbleTimer > 1.2 ? c.bubbleText : "",
          })),
        });
        const bots = Array.from(players.values()).filter((p) => p.isBot);
        if (bots.length) {
          wsSend({
            type: "bot_state",
            list: bots.map((b) => ({
              id: b.id,
              n: b.name,
              c: b.charId,
              tm: b.team,
              x: Math.round(b.x),
              y: Math.round(b.y),
              vx: Math.round(b.vx),
              vy: Math.round(b.vy),
              a: Number(b.aimAngle.toFixed(2)),
              hp: Math.round(b.hp),
              al: b.alive,
              th: b.thrusting,
              k: b.kills,
              d: b.deaths,
              w: b.slots[0]?.id,
            })),
          });
        }
      }
    }

    hudAccum += dt;
    if (hudAccum >= 0.1) {
      hudAccum = 0;
      updateHUD();
    }
  }

  // ===== RENDER =====
  function render() {
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, map.skyTop);
    sky.addColorStop(0.55, map.skyMid);
    sky.addColorStop(1, map.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Distant warm sun
    const sx = W * 0.72 - (cam.x / map.width) * 180;
    const sy = H * 0.22;
    const sunG = ctx.createRadialGradient(sx, sy, 14, sx, sy, 140);
    sunG.addColorStop(0, "rgba(255,248,210,0.95)");
    sunG.addColorStop(0.35, "rgba(255,196,100,0.45)");
    sunG.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, W, H);

    // Distant silhouette hills (parallax)
    ctx.fillStyle = "rgba(40, 28, 22, 0.28)";
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W + 40; x += 40) {
      const hx = x + cam.x * 0.14;
      const hy = H * 0.68 + Math.sin(hx * 0.004) * 58 + Math.cos(hx * 0.009) * 28;
      ctx.lineTo(x, hy);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    const shakeX = (Math.random() - 0.5) * cam.shake * 2;
    const shakeY = (Math.random() - 0.5) * cam.shake * 2;
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Clouds
    ctx.fillStyle = "rgba(255,248,236,0.38)";
    for (const cl of clouds) {
      ctx.beginPath();
      ctx.ellipse(cl.x, cl.y, cl.w * 0.5, cl.h * 0.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cl.x - cl.w * 0.25, cl.y + 8, cl.w * 0.32, cl.h * 0.38, 0, 0, Math.PI * 2);
      ctx.ellipse(cl.x + cl.w * 0.28, cl.y + 6, cl.w * 0.3, cl.h * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Background trees
    for (const tr of map.trees || []) {
      SPRITES.drawTree(ctx, tr, timeNow);
    }

    // Platforms
    for (const pl of map.platforms) {
      SPRITES.drawPlatform(ctx, pl, map);
    }

    // Gas clouds
    for (const gc of gasClouds) {
      const alpha = Math.min(0.6, gc.life * 0.14);
      const gg = ctx.createRadialGradient(gc.x, gc.y, 12, gc.x, gc.y, gc.r);
      gg.addColorStop(0, `rgba(132,204,22,${alpha})`);
      gg.addColorStop(1, "rgba(77,124,15,0)");
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, gc.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Item drops
    for (const it of itemDrops) {
      if (!it.available) continue;
      const bob = Math.sin(timeNow * 4 + it.x) * 4;
      ctx.save();
      ctx.translate(it.x, it.y - 12 + bob);
      ctx.fillStyle =
        it.kind === "medkit" ? "#ef4444" : it.kind === "armor" ? "#3b82f6" : it.kind === "grenades" ? "#f97316" : "#facc15";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-12, -12, 24, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.kind === "medkit" ? "+" : it.kind === "armor" ? "🛡" : it.kind === "grenades" ? "💣" : "⚡", 0, 1);
      ctx.restore();
    }

    // Weapon drops
    for (const wd of weaponDrops) {
      if (!wd.available) continue;
      const w = WEAPON_MAP[wd.weaponId];
      if (!w) continue;
      const bob = Math.sin(timeNow * 3 + wd.x) * 3.5;
      ctx.save();
      ctx.translate(wd.x, wd.y - 12 + bob);
      // Glow halo
      ctx.fillStyle = "rgba(250,204,21,0.18)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      SPRITES.drawGun(ctx, w, 0, false);
      ctx.fillStyle = "#fef08a";
      ctx.font = "bold 9px system-ui";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.lineWidth = 2.5;
      ctx.strokeText(w.name, 0, -16);
      ctx.fillText(w.name, 0, -16);
      ctx.restore();
    }

    // COWS & BUFFALOS!
    for (const c of cattle) {
      SPRITES.drawCattle(ctx, c, timeNow);
    }

    // Players
    for (const p of players.values()) {
      if (!p.alive) continue;
      const w = WEAPON_MAP[p.slots[p.activeSlot]?.id];
      const ow = WEAPON_MAP[p.slots[p.activeSlot === 0 ? 1 : 0]?.id];
      SPRITES.drawPlayer(ctx, p, w, ow, p.id === myNetId, timeNow);
    }

    // Grenades
    for (const g of grenades) {
      ctx.save();
      ctx.translate(g.x, g.y);
      ctx.fillStyle = g.kind === "gas" ? "#65a30d" : g.kind === "proxy" ? "#dc2626" : "#3f6212";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (Math.sin(timeNow * 24) > 0) {
        ctx.fillStyle = g.kind === "gas" ? "#bef264" : "#facc15";
        ctx.beginPath();
        ctx.arc(0, -2, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Bullets
    for (const b of bullets) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(Math.atan2(b.vy, b.vx));
      ctx.fillStyle = b.color;
      if (b.type === "plasma") {
        ctx.fillStyle = "rgba(6,182,212,0.4)";
        ctx.fillRect(-13, -5, 26, 10);
        ctx.fillStyle = "#67e8f9";
        ctx.fillRect(-10, -2.5, 20, 5);
      } else if (b.type === "flame") {
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, b.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.type === "rocket") {
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(-10, -4, 20, 8);
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.arc(-11, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-8, -1.8, 16, 3.6);
      }
      ctx.restore();
    }

    // Particles
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Brass shell casings & shotgun hulls
    for (const sc of casings) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, sc.life * 1.6);
      ctx.translate(sc.x, sc.y);
      ctx.rotate(sc.rot);
      ctx.fillStyle = sc.color;
      ctx.fillRect(-sc.len / 2, -1.3, sc.len, 2.6);
      ctx.fillStyle = "#b45309";
      ctx.fillRect(-sc.len / 2, -1.3, 1.8, 2.6);
      ctx.restore();
    }

    // Directional tactical muzzle flashes (fast layered glow — zero shadowBlur lag!)
    for (const mf of muzzleFlashes) {
      ctx.save();
      ctx.translate(mf.x, mf.y);
      ctx.rotate(mf.angle);
      ctx.scale(mf.scale, mf.scale);
      ctx.fillStyle = "rgba(249,115,22,0.55)";
      ctx.beginPath();
      ctx.arc(8, 0, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,250,205,0.96)";
      ctx.beginPath();
      ctx.moveTo(0, -3);
      ctx.lineTo(14, -7);
      ctx.lineTo(9, -1);
      ctx.lineTo(22, 0);
      ctx.lineTo(9, 1);
      ctx.lineTo(14, 7);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Floating damage/pickup texts
    for (const ft of floatingTexts) {
      ctx.globalAlpha = clamp(ft.life * 1.4, 0, 1);
      ctx.font = "bold 13px system-ui";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Hit marker crosshair feedback
    if (!isTouch) {
      const cx = mouse.x;
      const cy = mouse.y;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = hitMarkerTimer > 0 ? "#ef4444" : "#fef08a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.moveTo(-15, 0);
      ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.restore();
    }

    // Respawn banner
    const local = getLocalPlayer();
    if (local && !local.alive && !matchEnded) {
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(0, H / 2 - 42, W, 84);
      ctx.fillStyle = "#fde047";
      ctx.font = "900 28px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(`RESPAWNING IN ${local.respawnTimer.toFixed(1)}s`, W / 2, H / 2 + 10);
    }
  }

  function updateHUD() {
    const p = getLocalPlayer();
    if (!p) return;
    $("hpFill").style.width = `${clamp((p.hp / p.maxHp) * 100, 0, 100)}%`;
    $("hpText").textContent = `${Math.ceil(p.hp)}/${p.maxHp}`;
    $("armorFill").style.width = `${clamp((p.armor / 60) * 100, 0, 100)}%`;
    $("fuelFill").style.width = `${clamp((p.fuel / p.maxFuel) * 100, 0, 100)}%`;

    const slot = p.slots[p.activeSlot];
    const w = slot ? WEAPON_MAP[slot.id] : null;
    $("weaponName").textContent = (p.dualWield ? "DUAL " : "") + (w ? w.name : "-");
    $("ammoText").textContent = slot ? (slot.reloadTimer > 0 ? "RELOAD..." : `${slot.ammo} / ${slot.reserve}`) : "";
    $("grenadeCount").textContent = `${p.throwableType.toUpperCase()} x${p.grenades}`;
    $("scoreText").textContent = `${p.kills} K / ${p.deaths} D`;
    const mins = Math.floor(matchTimer / 60);
    const secs = String(Math.floor(matchTimer % 60)).padStart(2, "0");
    $("timerText").textContent = `${mins}:${secs}`;
    $("roomBadge").textContent = currentRoom ? `ROOM ${currentRoom.code}` : "SOLO vs BOTS";

    // Nearby gun prompt
    let nearGun = null;
    for (const wd of weaponDrops) {
      if (wd.available && dist(p.x, p.y, wd.x, wd.y) < 52) {
        nearGun = WEAPON_MAP[wd.weaponId]?.name;
        break;
      }
    }
    const hint = $("pickupHint");
    if (nearGun) {
      hint.textContent = `[E] Pick up ${nearGun}`;
      hint.classList.remove("hidden");
    } else {
      hint.classList.add("hidden");
    }

    // Kill feed DOM (only re-render when entries change — stops mobile reflow lag!)
    if (killFeedDirty) {
      killFeedDirty = false;
      $("killFeed").innerHTML = killFeed
        .map((k) => `<div class="kf-item" style="border-left-color:${k.color}">${k.text}</div>`)
        .join("");
    }

    // Tab scoreboard (throttled to 4 Hz when open)
    const sb = $("scoreboard");
    if (showScoreboard) {
      sb.classList.remove("hidden");
      if (timeNow - lastScoreboardUpdate > 0.25) {
        lastScoreboardUpdate = timeNow;
        const list = Array.from(players.values()).sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
        sb.innerHTML =
          `<h3>SCOREBOARD • First to ${selectedScoreLimit}</h3>` +
          list
            .map(
              (x, i) => `
          <div class="score-row ${x.id === myNetId ? "me" : ""}">
            <span>#${i + 1} ${x.name} (${getCharDef(x.charId).name})</span>
            <span>${x.kills} K • ${x.deaths} D</span>
          </div>`
            )
            .join("");
      }
    } else {
      sb.classList.add("hidden");
    }
  }

  function loop(ts) {
    if (!gameRunning) return;
    const dt = Math.min(0.05, (ts - lastFrame) / 1000);
    lastFrame = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // ===== ARMORY DRAWER (Instant Gun Tester for ALL 16 guns!) =====
  function buildArmory() {
    const grid = $("armoryGrid");
    grid.innerHTML = WEAPONS.map(
      (w) => `
      <button class="armory-btn" data-wid="${w.id}">
        <span class="aw-name">${w.name}</span>
        <span class="aw-meta">${w.cat} • DMG ${w.damage}${w.pellets > 1 ? "x" + w.pellets : ""}${w.dual ? " • DUAL" : ""}</span>
      </button>`
    ).join("");
    grid.querySelectorAll("[data-wid]").forEach((btn) => {
      btn.onclick = () => {
        const p = getLocalPlayer();
        if (!p) return;
        p.slots[p.activeSlot] = makeGunSlot(btn.dataset.wid);
        p.dualWield = WEAPON_MAP[p.slots[0].id]?.dual && WEAPON_MAP[p.slots[1].id]?.dual;
        AUDIO.playPickup();
        armoryOpen = false;
        $("armoryDrawer").classList.add("hidden");
      };
    });
  }

  function toggleArmory() {
    armoryOpen = !armoryOpen;
    $("armoryDrawer").classList.toggle("hidden", !armoryOpen);
  }

  // ===== KEYBOARD / MOUSE / TOUCH =====
  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(e.code)) {
      if (gameRunning) e.preventDefault();
    }
    keys[e.code] = true;
    const p = getLocalPlayer();
    if (!gameRunning || !p) return;

    if (e.code === "KeyR") startReload(p, p.slots[p.activeSlot]);
    if (e.code === "KeyE" || e.code === "KeyF") tryPickup(p);
    if (e.code === "KeyG") throwGrenade(p);
    if (e.code === "KeyV") performMelee(p);
    if (e.code === "KeyQ" || e.code === "Digit1" || e.code === "Digit2") {
      p.activeSlot = e.code === "Digit1" ? 0 : e.code === "Digit2" ? 1 : p.activeSlot === 0 ? 1 : 0;
    }
    if (e.code === "KeyX" || e.code === "ShiftLeft") {
      if (WEAPON_MAP[p.slots[0].id]?.dual && WEAPON_MAP[p.slots[1].id]?.dual) {
        p.dualWield = !p.dualWield;
      }
    }
    if (e.code === "KeyT") {
      const types = ["frag", "proxy", "gas"];
      p.throwableType = types[(types.indexOf(p.throwableType) + 1) % types.length];
    }
    if (e.code === "KeyB") toggleArmory();
    if (e.code === "KeyZ") cycleScope(1);
    if (e.code === "Tab") showScoreboard = true;
  });

  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
    if (e.code === "Tab") showScoreboard = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });
  canvas.addEventListener("mousedown", (e) => {
    if (!gameRunning || armoryOpen) return;
    AUDIO.unlock();
    if (e.button === 0) mouse.down = true;
    if (e.button === 2) {
      const p = getLocalPlayer();
      if (p) throwGrenade(p);
    }
  });
  window.addEventListener("mouseup", () => {
    mouse.down = false;
  });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    if (!gameRunning || armoryOpen) return;
    cycleScope(e.deltaY > 0 ? 1 : -1);
    e.preventDefault();
  }, { passive: false });

  // Touch Dual Joysticks (fixed-center origin + multi-touch identifier safe for Android & iOS!)
  const leftZone = $("joyLeft");
  const rightZone = $("joyRight");

  function updateStickFromTouch(zone, knobId, state, t, fireThreshold) {
    const r = zone.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const rawX = t.clientX - cx;
    const rawY = t.clientY - cy;
    const mag = Math.hypot(rawX, rawY);
    const maxR = Math.min(50, r.width * 0.48);
    if (mag > maxR) {
      state.dx = (rawX / mag) * maxR;
      state.dy = (rawY / mag) * maxR;
    } else {
      state.dx = rawX;
      state.dy = rawY;
    }
    if (fireThreshold) state.firing = mag > fireThreshold;
    $(knobId).style.transform = `translate(${state.dx.toFixed(1)}px, ${state.dy.toFixed(1)}px)`;
  }

  leftZone.addEventListener("touchstart", (e) => {
    AUDIO.unlock();
    const t = e.changedTouches[0];
    if (touchMove.active) return;
    touchMove.active = true;
    touchMove.id = t.identifier;
    updateStickFromTouch(leftZone, "joyLeftKnob", touchMove, t, 0);
    e.preventDefault();
  }, { passive: false });
  leftZone.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchMove.id) {
        updateStickFromTouch(leftZone, "joyLeftKnob", touchMove, t, 0);
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endLeft = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchMove.id) {
        touchMove.active = false;
        touchMove.id = null;
        touchMove.dx = 0;
        touchMove.dy = 0;
        $("joyLeftKnob").style.transform = `translate(0px, 0px)`;
      }
    }
  };
  leftZone.addEventListener("touchend", endLeft);
  leftZone.addEventListener("touchcancel", endLeft);

  rightZone.addEventListener("touchstart", (e) => {
    AUDIO.unlock();
    const t = e.changedTouches[0];
    if (touchAim.active) return;
    touchAim.active = true;
    touchAim.id = t.identifier;
    updateStickFromTouch(rightZone, "joyRightKnob", touchAim, t, 18);
    e.preventDefault();
  }, { passive: false });
  rightZone.addEventListener("touchmove", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchAim.id) {
        updateStickFromTouch(rightZone, "joyRightKnob", touchAim, t, 18);
      }
    }
    e.preventDefault();
  }, { passive: false });
  const endRight = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touchAim.id) {
        touchAim.active = false;
        touchAim.id = null;
        touchAim.dx = 0;
        touchAim.dy = 0;
        touchAim.firing = false;
        $("joyRightKnob").style.transform = `translate(0px, 0px)`;
      }
    }
  };
  rightZone.addEventListener("touchend", endRight);
  rightZone.addEventListener("touchcancel", endRight);

  // Dedicated Jetpack Boost hold button
  const boostBtn = $("tbBoost");
  boostBtn.addEventListener("touchstart", (e) => {
    AUDIO.unlock();
    touchBoostBtn = true;
    e.preventDefault();
  }, { passive: false });
  boostBtn.addEventListener("touchend", () => { touchBoostBtn = false; });
  boostBtn.addEventListener("touchcancel", () => { touchBoostBtn = false; });
  window.addEventListener("touchstart", () => AUDIO.unlock(), { once: true });

  // ===== UI WIRING =====
  function initMenuUI() {
    // Character cards + live canvas portraits
    const charBox = $("charSelect");
    charBox.innerHTML = CHARACTERS.map(
      (c) => `
      <div class="char-card ${c.id === selectedChar ? "active" : ""}" data-cid="${c.id}">
        <canvas width="110" height="118" id="port_${c.id}"></canvas>
        <div class="char-name">${c.name}</div>
        <div class="char-tag">${c.tag}</div>
        <div class="char-perk">${c.perkText}</div>
      </div>`
    ).join("");
    CHARACTERS.forEach((c) => SPRITES.drawPortrait($("port_" + c.id), c.id));
    charBox.querySelectorAll(".char-card").forEach((card) => {
      card.onclick = () => {
        selectedChar = card.dataset.cid;
        charBox.querySelectorAll(".char-card").forEach((x) => x.classList.toggle("active", x === card));
      };
    });

    // Maps
    const mapBox = $("mapSelect");
    mapBox.innerHTML = Object.values(MAPS)
      .map(
        (m) => `
      <button class="chip ${m.id === selectedMap ? "active" : ""}" data-mid="${m.id}">
        <b>${m.name}</b><small>${m.subtitle}</small>
      </button>`
      )
      .join("");
    mapBox.querySelectorAll(".chip").forEach((b) => {
      b.onclick = () => {
        selectedMap = b.dataset.mid;
        mapBox.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
      };
    });

    // Loadouts
    const loBox = $("loadoutSelect");
    loBox.innerHTML = LOADOUTS.map(
      (l) => `<button class="chip small ${l.id === selectedLoadout ? "active" : ""}" data-lid="${l.id}">${l.name}</button>`
    ).join("");
    loBox.querySelectorAll(".chip").forEach((b) => {
      b.onclick = () => {
        selectedLoadout = b.dataset.lid;
        loBox.querySelectorAll(".chip").forEach((x) => x.classList.toggle("active", x === b));
      };
    });

    $("botSlider").oninput = (e) => {
      selectedBots = Number(e.target.value);
      $("botLabel").textContent = `${selectedBots} Bots`;
    };
    $("modeSelect").onchange = (e) => {
      selectedMode = e.target.value;
    };

    $("btnPlaySolo").onclick = startSoloMatch;
    $("btnCreateRoom").onclick = () => {
      const btn = $("btnCreateRoom");
      btn.disabled = true;
      showMpMsg("Creating room…", "#fde047");
      setTimeout(() => { btn.disabled = false; }, 4000);
      connectWS(() => {
        const name = ($("playerName").value || "Inspector").trim().slice(0, 18);
        wsSend({
          type: "create_room",
          name,
          charId: selectedChar,
          mapId: selectedMap,
          mode: selectedMode,
          scoreLimit: selectedScoreLimit,
          timeLimit: 240,
          botCount: selectedBots,
        });
      });
    };
    const doJoinByCode = () => {
      const code = ($("joinCodeInput").value || "").trim().toUpperCase();
      if (!code || code.length < 4) {
        showMpMsg("Pehle 4-letter Room Code daalo (ya niche list mein JOIN dabao)!", "#f87171");
        $("joinCodeInput").focus();
        return;
      }
      const btn = $("btnJoinCode");
      btn.disabled = true;
      showMpMsg(`Joining room ${code}…`, "#fde047");
      setTimeout(() => { btn.disabled = false; }, 4000);
      connectWS(() => {
        const name = ($("playerName").value || "Inspector").trim().slice(0, 18);
        wsSend({ type: "join_room", code, name, charId: selectedChar });
      });
    };
    $("btnJoinCode").onclick = doJoinByCode;
    $("joinCodeInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") doJoinByCode();
    });
    $("btnRefreshRooms").onclick = () => {
      showMpMsg("Refreshing rooms…", "#fde047");
      connectWS(() => {
        wsSend({ type: "list_rooms" });
        showMpMsg("Room list updated!", "#4ade80");
      });
    };
    $("btnStartMP").onclick = () => wsSend({ type: "start_match" });
    $("btnLeaveLobby").onclick = backToMenu;
    $("btnBackMenu").onclick = backToMenu;
    $("btnPlayAgain").onclick = () => (isSolo ? startSoloMatch() : backToMenu());
    $("btnHudMenu").onclick = backToMenu;
    $("btnArmory").onclick = toggleArmory;
    if ($("btnScope")) $("btnScope").onclick = () => cycleScope(1);
    $("btnCloseArmory").onclick = toggleArmory;
    $("btnMute").onclick = () => {
      AUDIO.setMuted(!AUDIO.isMuted());
      $("btnMute").textContent = AUDIO.isMuted() ? "🔇" : "🔊";
    };
    const toggleFs = () => {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        tryEnterFullscreen(true);
      } else {
        try {
          (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
        } catch (_) {}
      }
    };
    $("btnFullscreen").onclick = toggleFs;
    if ($("btnMenuFs")) $("btnMenuFs").onclick = toggleFs;
    $("btnCopyInvite").onclick = () => {
      if (!currentRoom) return;
      const url = `${location.origin}/?room=${currentRoom.code}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          $("inviteFeedback").textContent = `Copied: ${url}`;
        }).catch(() => {
          $("inviteFeedback").textContent = url;
        });
      } else {
        $("inviteFeedback").textContent = url;
      }
    };

    // Mobile buttons
    $("tbGrenade").onclick = () => getLocalPlayer() && throwGrenade(getLocalPlayer());
    $("tbBombType").onclick = () => {
      const p = getLocalPlayer();
      if (!p) return;
      const types = ["frag", "proxy", "gas"];
      p.throwableType = types[(types.indexOf(p.throwableType) + 1) % types.length];
    };
    $("tbMelee").onclick = () => getLocalPlayer() && performMelee(getLocalPlayer());
    $("tbReload").onclick = () => {
      const p = getLocalPlayer();
      if (p) startReload(p, p.slots[p.activeSlot]);
    };
    $("tbSwap").onclick = () => {
      const p = getLocalPlayer();
      if (p) p.activeSlot = p.activeSlot === 0 ? 1 : 0;
    };
    $("tbDual").onclick = () => {
      const p = getLocalPlayer();
      if (p && WEAPON_MAP[p.slots[0].id]?.dual && WEAPON_MAP[p.slots[1].id]?.dual) {
        p.dualWield = !p.dualWield;
      }
    };
    $("tbPickup").onclick = () => getLocalPlayer() && tryPickup(getLocalPlayer());
    $("tbArmory").onclick = toggleArmory;

    // Unskippable Native MP4 Intro (/intro.mp4 — plays fullscreen with sound, auto-enters game when finished!)
    const roomParam = new URLSearchParams(location.search).get("room");
    const introOverlay = $("introOverlay");
    const introTapGate = $("introTapGate");
    const introPlayerBox = $("introPlayerBox");
    const introVideo = $("introVideo");
    const btnIntroFallback = $("btnIntroFallback");
    let introFinished = false;

    function finishIntro() {
      if (introFinished) return;
      introFinished = true;
      if (introVideo) {
        try {
          introVideo.pause();
          introVideo.currentTime = 0;
        } catch (_) {}
      }
      if (introPlayerBox) introPlayerBox.classList.add("hidden");
      if (introOverlay) introOverlay.classList.add("hidden");
      $("menuOverlay").classList.remove("hidden");
      AUDIO.unlock();
    }

    function showIntroFallback(msg) {
      if ($("introProgressNote") && msg) $("introProgressNote").textContent = msg;
      if (btnIntroFallback) btnIntroFallback.classList.remove("hidden");
    }

    function startNativeIntro() {
      introFinished = false;
      if (introTapGate) introTapGate.classList.add("hidden");
      if (introPlayerBox) introPlayerBox.classList.remove("hidden");
      if (btnIntroFallback) btnIntroFallback.classList.add("hidden");
      if ($("introProgressNote")) {
        $("introProgressNote").textContent = "🎬 Playing Intro… Game starts automatically when it finishes!";
      }
      if (!introVideo) {
        finishIntro();
        return;
      }
      introVideo.currentTime = 0;
      introVideo.muted = false;
      introVideo.volume = 1.0;
      if (location.protocol === "file:") {
        introVideo.src = "public/intro.mp4";
      }
      const p = introVideo.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          // If browser blocks unmuted play somehow, retry muted once or show fallback
          introVideo.muted = true;
          introVideo.play().catch(() => showIntroFallback("Tap below to continue to game"));
        });
      }
    }

    if (introVideo) {
      introVideo.addEventListener("ended", finishIntro);
      introVideo.addEventListener("error", () => showIntroFallback("Could not load intro video — tap to continue"));
    }

    function openIntro() {
      $("menuOverlay").classList.add("hidden");
      if (introOverlay) introOverlay.classList.remove("hidden");
      startNativeIntro();
    }

    if ($("btnStartIntro")) {
      $("btnStartIntro").onclick = () => {
        AUDIO.unlock();
        if (isTouch) tryEnterFullscreen();
        startNativeIntro();
      };
    }
    if ($("btnSkipGate")) {
      $("btnSkipGate").onclick = () => {
        if (isTouch) tryEnterFullscreen();
        finishIntro();
      };
    }
    if ($("btnSkipIntro")) $("btnSkipIntro").onclick = finishIntro;
    if (btnIntroFallback) btnIntroFallback.onclick = finishIntro;
    if ($("btnWatchIntro")) $("btnWatchIntro").onclick = openIntro;

    if (roomParam) {
      $("joinCodeInput").value = roomParam.toUpperCase().slice(0, 4);
      finishIntro();
    }

    // Register Service Worker for Android & iOS installable PWA
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    buildArmory();
    connectWS();
  }

  initMenuUI();
})();
