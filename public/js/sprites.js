/* Gaon Militia - Stylized 2D Canvas Sprites: 3 Detective Squad Characters, 16 Guns, Cows & Buffalos, Props */

window.GM_SPRITES = (function () {
  function drawGun(ctx, weapon, recoil = 0, isDualOff = false) {
    if (!weapon) return;
    ctx.save();
    ctx.translate(-recoil * 1.4, isDualOff ? 3 : 0);
    const L = weapon.length;
    const H = weapon.height;

    // Grip / Stock
    ctx.fillStyle = weapon.accent || "#1e293b";
    ctx.fillRect(-4, 0, 6, 8);
    if (L >= 30 && weapon.id !== "minigun") {
      ctx.fillRect(-10, -1, 10, H * 0.72);
    }

    // Body / Barrel
    ctx.fillStyle = weapon.color || "#475569";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-2, -H * 0.55, L, H * 0.75);
    ctx.strokeRect(-2, -H * 0.55, L, H * 0.75);

    // Weapon-specific iconic details
    if (weapon.id === "sniper") {
      // Scope
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(6, -H * 0.55 - 6, 18, 5);
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(23, -H * 0.55 - 5, 2, 3);
      // Long thin barrel
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(L - 4, -3, 10, 4);
    } else if (weapon.id === "rpg") {
      // Warhead peeking out
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.moveTo(L - 2, -6);
      ctx.lineTo(L + 10, -1);
      ctx.lineTo(L - 2, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.fillRect(8, -H * 0.55, 6, H * 0.75);
    } else if (weapon.id === "ak47") {
      // Curved mag
      ctx.fillStyle = "#27272a";
      ctx.beginPath();
      ctx.moveTo(10, 2);
      ctx.lineTo(15, 2);
      ctx.lineTo(18, 12);
      ctx.lineTo(12, 12);
      ctx.closePath();
      ctx.fill();
    } else if (weapon.id === "m4" || weapon.id === "aug" || weapon.id === "mp5") {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(10, 1, 5, 8);
      if (weapon.id === "aug") {
        ctx.fillRect(8, -H * 0.55 - 5, 14, 4);
      }
    } else if (weapon.id === "minigun") {
      // Triple rotary barrels + yellow handle
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(2, -H * 0.9, 10, 5);
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(12, -5, L - 10, 2.5);
      ctx.fillRect(12, -1.5, L - 10, 2.5);
      ctx.fillRect(12, 2, L - 10, 2.5);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(24, -6, 4, 12);
    } else if (weapon.id === "flamethrower") {
      ctx.fillStyle = "#f97316";
      ctx.fillRect(6, 2, 14, 7);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(L - 3, -3, 7, 5);
    } else if (weapon.id === "plasma") {
      // Glowing cyan coils
      ctx.fillStyle = "#67e8f9";
      ctx.shadowColor = "#06b6d4";
      ctx.shadowBlur = 8;
      ctx.fillRect(6, -3, L - 12, 4);
      ctx.shadowBlur = 0;
    } else if (weapon.id === "gasgun") {
      ctx.fillStyle = "#84cc16";
      ctx.fillRect(8, -2, 14, 8);
      ctx.fillStyle = "#14532d";
      ctx.fillRect(L - 4, -5, 6, 10);
    } else if (weapon.id === "autoshotgun") {
      // Drum mag
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.arc(13, 6, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (weapon.id === "shotgun" || weapon.id === "sawedoff") {
      ctx.fillStyle = "#334155";
      ctx.fillRect(14, 1, 10, 4);
    }

    ctx.restore();
  }

  function drawCharacterHead(ctx, ch, facing = 1, lookY = 0, radius = 12) {
    ctx.save();
    // Face shape
    ctx.fillStyle = ch.skinColor;
    ctx.strokeStyle = "#1e1612";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle jaw shade
    ctx.fillStyle = ch.skinShade;
    ctx.beginPath();
    ctx.arc(0, radius * 0.25, radius * 0.85, 0.2, Math.PI - 0.2);
    ctx.fill();

    // Hair / Cap
    if (ch.hasCap) {
      // Dark tactical baseball cap (Agent Cap)
      ctx.fillStyle = ch.capColor || "#1e2636";
      ctx.beginPath();
      ctx.arc(0, -radius * 0.18, radius * 1.03, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Visor
      ctx.fillStyle = "#101622";
      ctx.beginPath();
      ctx.ellipse(facing * radius * 0.65, -radius * 0.2, radius * 0.68, radius * 0.23, facing * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ch.id === "boss") {
      // Slick combed-back dark hair with slightly raised top
      ctx.fillStyle = ch.hairColor;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.35, radius * 0.92, Math.PI * 1.08, -0.08);
      ctx.quadraticCurveTo(radius * 0.5, -radius * 0.95, 0, -radius * 1.05);
      ctx.quadraticCurveTo(-radius * 0.5, -radius * 0.95, -radius * 0.9, -radius * 0.4);
      ctx.fill();
      // Sideburn temples
      ctx.fillRect(-facing * radius * 0.85, -radius * 0.35, 3, 6);
    } else {
      // Short dense hair (Agent Darwaza)
      ctx.fillStyle = ch.hairColor;
      ctx.beginPath();
      ctx.arc(0, -radius * 0.25, radius * 1.0, Math.PI * 1.02, -0.02);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, -radius * 0.78, radius * 0.75, radius * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Eyes & stern detective brows
    const ex = facing * radius * 0.36;
    const ey = -radius * 0.08 + lookY * 2;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.ellipse(ex, ey, radius * 0.2, radius * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(ex + facing * 1, ey, radius * 0.1, 0, Math.PI * 2);
    ctx.fill();

    // Thick expressive eyebrows
    ctx.strokeStyle = "#181310";
    ctx.lineWidth = Math.max(1.8, radius * 0.16);
    ctx.beginPath();
    ctx.moveTo(ex - facing * radius * 0.24, ey - radius * 0.22);
    ctx.lineTo(ex + facing * radius * 0.24, ey - radius * 0.14);
    ctx.stroke();

    // Mustache (Boss & Cap!)
    if (ch.hasMustache) {
      ctx.fillStyle = "#1a1412";
      ctx.beginPath();
      ctx.moveTo(ex - facing * radius * 0.25, radius * 0.28);
      ctx.quadraticCurveTo(ex + facing * radius * 0.1, radius * 0.12, ex + facing * radius * 0.42, radius * 0.34);
      ctx.quadraticCurveTo(ex + facing * radius * 0.1, radius * 0.46, ex - facing * radius * 0.25, radius * 0.38);
      ctx.closePath();
      ctx.fill();
    } else {
      // Determined straight mouth (Darwaza)
      ctx.strokeStyle = "#5c3422";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ex - facing * radius * 0.2, radius * 0.36);
      ctx.lineTo(ex + facing * radius * 0.25, radius * 0.33);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawPortrait(canvas, charId) {
    if (!canvas) return;
    const ch = window.GM_DATA.CHARACTERS.find((c) => c.id === charId) || window.GM_DATA.CHARACTERS[0];
    const ctx = canvas.getContext("2d");
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Warm spotlight backdrop
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.22, 6, W * 0.5, H * 0.55, W * 0.72);
    grad.addColorStop(0, "rgba(255, 208, 128, 0.45)");
    grad.addColorStop(0.55, "rgba(120, 68, 28, 0.28)");
    grad.addColorStop(1, "rgba(16, 12, 10, 0.95)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W * 0.5, H * 0.86);

    // Shoulders / Suit
    const sw = ch.broad ? 46 : 38;
    ctx.fillStyle = ch.suitColor;
    ctx.strokeStyle = "#141414";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-sw, 18);
    ctx.quadraticCurveTo(-sw, -24, -14, -28);
    ctx.lineTo(14, -28);
    ctx.quadraticCurveTo(sw, -24, sw, 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner shirt collar
    ctx.fillStyle = ch.shirtColor;
    ctx.beginPath();
    ctx.moveTo(-12, -28);
    ctx.lineTo(12, -28);
    ctx.lineTo(6, 18);
    ctx.lineTo(-6, 18);
    ctx.closePath();
    ctx.fill();

    // Patterned tie for Boss
    if (ch.hasTie) {
      ctx.fillStyle = "#151515";
      ctx.beginPath();
      ctx.moveTo(-5, -24);
      ctx.lineTo(5, -24);
      ctx.lineTo(7, 14);
      ctx.lineTo(0, 20);
      ctx.lineTo(-7, 14);
      ctx.closePath();
      ctx.fill();
      // Funky colorful dots
      const dots = [
        { x: -2, y: -14, c: "#ef4444" },
        { x: 2, y: -8, c: "#facc15" },
        { x: -1, y: -1, c: "#ffffff" },
        { x: 2, y: 6, c: "#ef4444" },
        { x: -2, y: 11, c: "#facc15" },
      ];
      for (const d of dots) {
        ctx.fillStyle = d.c;
        ctx.beginPath();
        ctx.arc(d.x, d.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Shoulder strap for Darwaza
    if (ch.hasStrap) {
      ctx.fillStyle = "#3a2515";
      ctx.fillRect(-26, -26, 9, 44);
      ctx.fillStyle = "#9ca3af";
      ctx.fillRect(-24, -10, 5, 4);
    }

    // Head front-facing
    ctx.translate(0, -48);
    ctx.fillStyle = ch.skinColor;
    ctx.strokeStyle = "#1e1612";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, ch.broad ? 21 : 19, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Ears
    ctx.beginPath();
    ctx.ellipse(-20, 2, 4, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(20, 2, 4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair / Cap
    if (ch.hasCap) {
      ctx.fillStyle = ch.capColor || "#1e2636";
      ctx.beginPath();
      ctx.arc(0, -6, 21, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#101622";
      ctx.beginPath();
      ctx.ellipse(0, -6, 23, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (ch.id === "boss") {
      ctx.fillStyle = ch.hairColor;
      ctx.beginPath();
      ctx.moveTo(-18, -8);
      ctx.quadraticCurveTo(-16, -27, 0, -28);
      ctx.quadraticCurveTo(16, -27, 18, -8);
      ctx.quadraticCurveTo(10, -17, 0, -15);
      ctx.quadraticCurveTo(-10, -17, -18, -8);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = ch.hairColor;
      ctx.beginPath();
      ctx.arc(0, -7, 20, Math.PI * 1.02, -0.02);
      ctx.quadraticCurveTo(0, -20, -20, -8);
      ctx.fill();
    }

    // Eyes + stern brows
    [-7, 7].forEach((ox) => {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.ellipse(ox, -1, 4.2, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(ox, -1, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#18120f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      const s = ox < 0 ? 1 : -1;
      ctx.moveTo(ox - s * 5, -7);
      ctx.lineTo(ox + s * 5, -4);
      ctx.stroke();
    });

    // Nose
    ctx.strokeStyle = ch.skinShade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(-2, 7);
    ctx.lineTo(2, 7);
    ctx.stroke();

    // Mustache / Mouth
    if (ch.hasMustache) {
      ctx.fillStyle = "#1a1412";
      ctx.beginPath();
      ctx.moveTo(-11, 12);
      ctx.quadraticCurveTo(-4, 6, 0, 10);
      ctx.quadraticCurveTo(4, 6, 11, 12);
      ctx.quadraticCurveTo(4, 15, 0, 13);
      ctx.quadraticCurveTo(-4, 15, -11, 12);
      ctx.fill();
    } else {
      ctx.strokeStyle = "#553020";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-7, 13);
      ctx.lineTo(7, 12);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawPlayer(ctx, p, weapon, offWeapon, isLocal, t) {
    const ch = window.GM_DATA.CHARACTERS.find((c) => c.id === p.charId) || window.GM_DATA.CHARACTERS[0];
    const facing = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
    const crouchOffset = p.crouching ? 10 : 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Subtle ground shadow
    if (p.onGround) {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 23, 14, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Jetpack on back
    ctx.save();
    ctx.scale(facing, 1);
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.4;
    ctx.fillRect(-15, -11 + crouchOffset, 9, 18);
    ctx.strokeRect(-15, -11 + crouchOffset, 9, 18);
    // Orange stripe
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-14, -3 + crouchOffset, 7, 3);
    // Jetpack flame!
    if (p.thrusting && p.fuel > 0) {
      const flick = 10 + Math.sin(t * 50) * 6 + Math.random() * 6;
      const g = ctx.createLinearGradient(-10, 7 + crouchOffset, -10, 7 + crouchOffset + flick);
      g.addColorStop(0, "#fff");
      g.addColorStop(0.35, "#facc15");
      g.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, 7 + crouchOffset);
      ctx.lineTo(-7, 7 + crouchOffset);
      ctx.lineTo(-10.5, 7 + crouchOffset + flick);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Animated legs
    const walk = Math.abs(p.vx) > 20 && p.onGround ? Math.sin(t * 14) * 7 : p.onGround ? 0 : 4;
    ctx.strokeStyle = ch.suitDark;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-4, 9 + crouchOffset * 0.5);
    ctx.lineTo(-4 - walk, 21);
    ctx.moveTo(4, 9 + crouchOffset * 0.5);
    ctx.lineTo(4 + walk, 21);
    ctx.stroke();

    // Boots
    ctx.fillStyle = "#18181b";
    ctx.fillRect(-8 - walk, 19, 9, 5);
    ctx.fillRect(0 + walk, 19, 9, 5);

    // Torso
    const tw = ch.broad ? 22 : 18;
    ctx.fillStyle = p.hitFlash > 0 ? "#ffffff" : ch.suitColor;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -10 + crouchOffset, tw, 22 - crouchOffset * 0.4, 5);
    ctx.fill();
    ctx.stroke();

    // Shirt & Tie / Strap
    ctx.fillStyle = ch.shirtColor;
    ctx.fillRect(-4, -10 + crouchOffset, 8, 16 - crouchOffset * 0.4);
    if (ch.hasTie) {
      ctx.fillStyle = "#111";
      ctx.fillRect(-2, -9 + crouchOffset, 4, 14 - crouchOffset * 0.4);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(-1.5, -5 + crouchOffset, 3, 2.5);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(-1.5, 0 + crouchOffset, 3, 2.5);
    }
    if (ch.hasStrap) {
      ctx.fillStyle = "#3a2515";
      ctx.fillRect(facing * 3 - 2, -10 + crouchOffset, 4, 21 - crouchOffset * 0.4);
    }

    // Team ring / badge
    if (p.team !== undefined && p.teamMode) {
      ctx.fillStyle = p.team === 0 ? "#38bdf8" : "#f43f5e";
      ctx.beginPath();
      ctx.arc(0, 2 + crouchOffset * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.save();
    ctx.translate(0, -21 + crouchOffset);
    drawCharacterHead(ctx, ch, facing, Math.sin(p.aimAngle), 12);
    ctx.restore();

    // Melee slash arc visual!
    if (p.meleeTimer > 0) {
      ctx.save();
      ctx.rotate(p.aimAngle);
      ctx.strokeStyle = "rgba(248,250,252,0.9)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(10, 0, 38, -0.9, 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // Dual-wield off-hand weapon behind/beside
    if (p.dualWield && offWeapon) {
      ctx.save();
      ctx.translate(facing * -4, -3 + crouchOffset);
      ctx.rotate(p.aimAngle + 0.08);
      if (facing < 0) ctx.scale(1, -1);
      drawGun(ctx, offWeapon, p.recoil * 0.8, true);
      ctx.restore();
    }

    // Primary Aiming Arm + Gun
    ctx.save();
    ctx.translate(facing * 2, -2 + crouchOffset);
    ctx.rotate(p.aimAngle);
    if (facing < 0) ctx.scale(1, -1);

    // Sniper laser sight
    if (weapon && weapon.laser && p.alive) {
      ctx.save();
      ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(weapon.length + 4, -2);
      ctx.lineTo(680, -2);
      ctx.stroke();
      ctx.restore();
    }

    drawGun(ctx, weapon, p.recoil || 0, false);

    // Hand gripping gun
    ctx.fillStyle = ch.skinColor;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(2, 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Nameplate & Health bar above head
    ctx.fillStyle = isLocal ? "#fde047" : "#f8fafc";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.strokeStyle = "rgba(0,0,0,0.8)";
    ctx.lineWidth = 3;
    ctx.strokeText(p.name, 0, -44 + crouchOffset);
    ctx.fillText(p.name, 0, -44 + crouchOffset);

    if (!isLocal) {
      const bw = 34;
      const hpPct = Math.max(0, Math.min(1, p.hp / p.maxHp));
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(-bw / 2, -39 + crouchOffset, bw, 5);
      ctx.fillStyle = hpPct > 0.5 ? "#22c55e" : hpPct > 0.25 ? "#f59e0b" : "#ef4444";
      ctx.fillRect(-bw / 2 + 1, -38 + crouchOffset, (bw - 2) * hpPct, 3);
    }

    // Speech bubble Hinglish callout!
    if (p.bubbleText && p.bubbleTimer > 0) {
      ctx.save();
      ctx.font = "bold 11px system-ui, sans-serif";
      const tw2 = ctx.measureText(p.bubbleText).width + 14;
      const by = -68 + crouchOffset;
      ctx.fillStyle = "rgba(255, 251, 235, 0.96)";
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-tw2 / 2, by - 12, tw2, 20, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#111827";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(p.bubbleText, 0, by - 2);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawCattle(ctx, c, t) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Subtle ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hop offset when startled by explosions/bullets
    ctx.translate(0, -c.hopY);
    if (c.facing < 0) ctx.scale(-1, 1);

    const isBuff = c.kind === "buffalo";
    const bodyCol = isBuff ? "#25262b" : "#f5f0e6";
    const shadeCol = isBuff ? "#141518" : "#ddd3c0";
    const moving = Math.abs(c.vx) > 5;
    const speedAnim = c.chargeTimer > 0 ? 18 : 7;
    const legSwing = moving ? Math.sin(t * speedAnim + c.animSeed) * (c.chargeTimer > 0 ? 9 : 4.5) : 0;

    // Slight forward tilt when stampede charging
    if (c.chargeTimer > 0) ctx.rotate(0.08);

    // Tail
    const tailWag = Math.sin(t * 5 + c.animSeed) * 8;
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-28, -26);
    ctx.quadraticCurveTo(-36, -18, -33 + tailWag * 0.4, -7);
    ctx.stroke();
    ctx.fillStyle = isBuff ? "#0f1012" : "#5c3d24";
    ctx.beginPath();
    ctx.ellipse(-33 + tailWag * 0.4, -5, 3, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();

    // Back legs
    ctx.strokeStyle = shadeCol;
    ctx.lineWidth = isBuff ? 8 : 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-18, -17);
    ctx.lineTo(-18 - legSwing, -2);
    ctx.moveTo(14, -17);
    ctx.lineTo(14 + legSwing, -2);
    ctx.stroke();

    // Udder (cow)
    if (!isBuff) {
      ctx.fillStyle = "#f4a4b4";
      ctx.beginPath();
      ctx.ellipse(-8, -12, 8, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main stout body
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-29, -40, 56, isBuff ? 28 : 26, isBuff ? 11 : 10);
    ctx.fill();
    ctx.stroke();

    // Cow brown patches!
    if (!isBuff) {
      ctx.fillStyle = "#8a5228";
      ctx.beginPath();
      ctx.ellipse(-10, -32, 11, 7, 0.2, 0, Math.PI * 2);
      ctx.ellipse(12, -26, 8, 6, -0.3, 0, Math.PI * 2);
      ctx.ellipse(-20, -23, 6, 4, 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Buffalo sheen highlight
      ctx.fillStyle = "rgba(148,163,184,0.16)";
      ctx.beginPath();
      ctx.ellipse(0, -35, 22, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Front legs
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = isBuff ? 8 : 6.5;
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-12 + legSwing, -2);
    ctx.moveTo(20, -16);
    ctx.lineTo(20 - legSwing, -2);
    ctx.stroke();
    // Hooves
    ctx.fillStyle = "#111";
    ctx.fillRect(-21 - legSwing, -4, 7, 4);
    ctx.fillRect(-15 + legSwing, -4, 7, 4);
    ctx.fillRect(11 + legSwing, -4, 7, 4);
    ctx.fillRect(17 - legSwing, -4, 7, 4);

    // Desi brass neck bell for Cow!
    if (!isBuff) {
      ctx.strokeStyle = "#b91c1c";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, -32);
      ctx.lineTo(26, -20);
      ctx.stroke();
      ctx.fillStyle = "#facc15";
      ctx.strokeStyle = "#78350f";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(25, -18, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Head (dips when grazing)
    const headDip = !moving && c.chargeTimer <= 0 ? 7 + Math.sin(t * 2.5 + c.animSeed) * 2.5 : 0;
    ctx.save();
    ctx.translate(29, -35 + headDip);

    // Horns
    if (isBuff) {
      // Wide swept-back crescent horns
      ctx.strokeStyle = "#3f3f46";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.quadraticCurveTo(-15, -20, -24, -6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.quadraticCurveTo(-8, -19, -15, -9);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#d6c5a3";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-2, -9);
      ctx.quadraticCurveTo(-6, -20, 3, -18);
      ctx.stroke();
    }

    // Head box
    ctx.fillStyle = bodyCol;
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-8, -10, isBuff ? 24 : 22, isBuff ? 19 : 18, 7);
    ctx.fill();
    ctx.stroke();

    // Drooping ear
    ctx.fillStyle = shadeCol;
    ctx.beginPath();
    ctx.ellipse(-6, -4, 6, 3.2, -0.4, 0, Math.PI * 2);
    ctx.fill();

    // Muzzle / Snout
    ctx.fillStyle = isBuff ? "#3f3f46" : "#f4b2bc";
    ctx.beginPath();
    ctx.roundRect(7, -2, 11, 11, 5);
    ctx.fill();
    ctx.fillStyle = "#1f1f1f";
    ctx.beginPath();
    ctx.arc(10, 3, 1.5, 0, Math.PI * 2);
    ctx.arc(15, 3, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = c.chargeTimer > 0 ? "#ef4444" : "#111";
    ctx.beginPath();
    ctx.arc(4, -3, c.chargeTimer > 0 ? 2.6 : 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Undo flip for text bubbles
    if (c.facing < 0) ctx.scale(-1, 1);

    if (c.chargeTimer > 0) {
      ctx.fillStyle = "#ef4444";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2.5;
      ctx.font = "900 18px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText("!", 10, -56);
      ctx.fillText("!", 10, -56);
    }

    if (c.bubbleTimer > 0 && c.bubbleText) {
      ctx.font = "bold 12px system-ui, sans-serif";
      const tw = ctx.measureText(c.bubbleText).width + 14;
      ctx.fillStyle = isBuff ? "#1e293b" : "#fefce8";
      ctx.strokeStyle = isBuff ? "#facc15" : "#78350f";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -74, tw, 20, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isBuff ? "#fef08a" : "#713f12";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.bubbleText, 0, -64);
    }

    ctx.restore();
  }

  function drawTree(ctx, tree, t) {
    const s = tree.scale || 1;
    ctx.save();
    ctx.translate(tree.x, tree.y);
    ctx.scale(s, s);
    // Trunk
    ctx.fillStyle = "#5b3b24";
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(-9, -110);
    ctx.lineTo(9, -110);
    ctx.lineTo(15, 0);
    ctx.closePath();
    ctx.fill();
    // Swaying Neem canopy
    const sway = Math.sin(t * 1.1 + tree.x) * 3;
    const blobs = [
      { x: -34 + sway, y: -120, r: 34, c: "#2e6b27" },
      { x: 34 + sway, y: -116, r: 32, c: "#2d6026" },
      { x: 0 + sway, y: -146, r: 42, c: "#3f8730" },
      { x: -18 + sway, y: -135, r: 28, c: "#4d9c38" },
      { x: 22 + sway, y: -132, r: 26, c: "#58aa3e" },
    ];
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPlatform(ctx, p, map) {
    ctx.save();
    if (p.type === "earth") {
      ctx.fillStyle = map.groundColor;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      // Grass top strip
      ctx.fillStyle = map.grassColor;
      ctx.fillRect(p.x, p.y, p.w, 12);
      // Dirt strata speckles
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      for (let x = p.x + 20; x < p.x + p.w - 20; x += 65) {
        ctx.fillRect(x, p.y + 30 + (x % 37), 22, 6);
      }
    } else if (p.type === "brick") {
      ctx.fillStyle = "#9c4a32";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = "rgba(255,235,215,0.2)";
      ctx.lineWidth = 1;
      for (let y = p.y; y < p.y + p.h; y += 14) {
        ctx.beginPath();
        ctx.moveTo(p.x, y);
        ctx.lineTo(p.x + p.w, y);
        ctx.stroke();
        const off = ((y - p.y) / 14) % 2 === 0 ? 0 : 14;
        for (let x = p.x + off; x < p.x + p.w; x += 28) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, Math.min(p.y + p.h, y + 14));
          ctx.stroke();
        }
      }
      ctx.strokeStyle = "#3e1d12";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.type === "thatch") {
      ctx.fillStyle = "#c89b3c";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = "#7a5817";
      ctx.lineWidth = 2;
      for (let x = p.x; x < p.x + p.w; x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, p.y);
        ctx.lineTo(x - 4, p.y + p.h + 5);
        ctx.stroke();
      }
    } else if (p.type === "wood") {
      ctx.fillStyle = "#8d5b32";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "#b07949";
      ctx.fillRect(p.x, p.y, p.w, 6);
      ctx.strokeStyle = "#3c2310";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else if (p.type === "stone") {
      ctx.fillStyle = map.stoneColor || "#64748b";
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = "rgba(255,255,255,0.14)";
      ctx.fillRect(p.x, p.y, p.w, 6);
      ctx.strokeStyle = "#1f2937";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x, p.y, p.w, p.h);
    } else {
      ctx.fillStyle = "#292524";
      ctx.fillRect(p.x, p.y, p.w, p.h);
    }
    ctx.restore();
  }

  return { drawGun, drawPortrait, drawPlayer, drawCattle, drawTree, drawPlatform };
})();
