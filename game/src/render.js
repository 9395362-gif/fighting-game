// Procedural 2D canvas renderer for Lantern Clash: dusk rooftop stage, articulated fighters, and VFX.

import { getMove, STAGE } from './fighters.js';

const LANTERN_POSITIONS = [
  { x: 162, y: 190, scale: 1.04, tint: '#ff963c', phase: 0.2 },
  { x: 318, y: 218, scale: 0.88, tint: '#ff6e30', phase: 1.1 },
  { x: 484, y: 230, scale: 0.8, tint: '#ffad45', phase: 2.0 },
  { x: 796, y: 230, scale: 0.8, tint: '#ffad45', phase: 2.9 },
  { x: 962, y: 218, scale: 0.88, tint: '#ff6e30', phase: 3.8 },
  { x: 1118, y: 190, scale: 1.04, tint: '#ff963c', phase: 4.7 },
];

const SKYLINE_FAR = [
  { x: 0, w: 120, h: 170, pagoda: false },
  { x: 108, w: 130, h: 215, pagoda: true },
  { x: 230, w: 110, h: 155, pagoda: false },
  { x: 332, w: 146, h: 195, pagoda: false },
  { x: 472, w: 124, h: 230, pagoda: true },
  { x: 590, w: 142, h: 168, pagoda: false },
  { x: 726, w: 138, h: 210, pagoda: false },
  { x: 856, w: 128, h: 240, pagoda: true },
  { x: 978, w: 134, h: 176, pagoda: false },
  { x: 1104, w: 180, h: 204, pagoda: false },
];

const SKYLINE_NEAR = [
  { x: -10, w: 165, h: 132, eaves: true },
  { x: 168, w: 144, h: 108, eaves: false },
  { x: 326, w: 178, h: 122, eaves: true },
  { x: 520, w: 152, h: 98, eaves: false },
  { x: 690, w: 186, h: 128, eaves: true },
  { x: 896, w: 158, h: 104, eaves: false },
  { x: 1068, w: 222, h: 136, eaves: true },
];

const STARS = [
  [120, 74, 1.5], [260, 52, 1.2], [412, 92, 1.6], [538, 60, 1.1],
  [680, 48, 1.4], [830, 82, 1.2], [964, 58, 1.7], [1142, 86, 1.3],
  [192, 128, 1.1], [612, 118, 1.2], [1048, 122, 1.1], [742, 102, 1.4],
];

function drawSkyAndMoon(ctx, t) {
  // Deep twilight sky gradient — kept rich & calm so bright fighters pop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, STAGE.groundY);
  skyGrad.addColorStop(0, '#0f1328');
  skyGrad.addColorStop(0.36, '#1e2042');
  skyGrad.addColorStop(0.7, '#3f2a4c');
  skyGrad.addColorStop(0.92, '#7d4452');
  skyGrad.addColorStop(1, '#a95f52');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, STAGE.width, STAGE.groundY);

  // Twinkling twilight stars near zenith
  for (let i = 0; i < STARS.length; i++) {
    const [sx, sy, r] = STARS[i];
    const twinkle = 0.35 + 0.45 * Math.sin(t * 1.8 + i * 1.3);
    ctx.fillStyle = `rgba(255, 244, 214, ${twinkle.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous dusk moon + atmospheric halo
  const moonX = 640;
  const moonY = 178;
  const halo = ctx.createRadialGradient(moonX, moonY, 34, moonX, moonY, 225);
  halo.addColorStop(0, 'rgba(255, 232, 178, 0.32)');
  halo.addColorStop(0.45, 'rgba(244, 178, 128, 0.12)');
  halo.addColorStop(1, 'rgba(244, 178, 128, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 225, 0, Math.PI * 2);
  ctx.fill();

  const moonGrad = ctx.createRadialGradient(moonX - 16, moonY - 16, 8, moonX, moonY, 64);
  moonGrad.addColorStop(0, '#fff9e6');
  moonGrad.addColorStop(0.75, '#f8dfb0');
  moonGrad.addColorStop(1, '#e7bc82');
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 62, 0, Math.PI * 2);
  ctx.fill();

  // Subtle moon craters
  ctx.fillStyle = 'rgba(186, 146, 102, 0.2)';
  ctx.beginPath();
  ctx.arc(moonX + 18, moonY - 10, 12, 0, Math.PI * 2);
  ctx.arc(moonX - 14, moonY + 18, 9, 0, Math.PI * 2);
  ctx.arc(moonX + 8, moonY + 22, 6, 0, Math.PI * 2);
  ctx.fill();

  // Soft drifting dusk clouds
  ctx.fillStyle = 'rgba(54, 34, 68, 0.36)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 360 + t * (5 + i * 1.5)) % (STAGE.width + 280)) - 140;
    const cy = 148 + (i % 2) * 56;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 52, cy - 8, 84, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSkyline(ctx) {
  const baseY = STAGE.groundY - 46;

  // Distant muted city & pagoda silhouettes
  ctx.fillStyle = '#1d1c38';
  for (const b of SKYLINE_FAR) {
    const topY = baseY - b.h;
    ctx.fillRect(b.x, topY, b.w, b.h + 40);
    if (b.pagoda) {
      // Swept tiered pagoda roofs
      for (let tier = 0; tier < 3; tier++) {
        const ty = topY - tier * 24;
        const tw = b.w * (1 - tier * 0.22);
        const tx = b.x + (b.w - tw) * 0.5;
        ctx.beginPath();
        ctx.moveTo(tx - 16, ty + 10);
        ctx.quadraticCurveTo(tx + tw * 0.5, ty - 8, tx + tw + 16, ty + 10);
        ctx.lineTo(tx + tw - 4, ty + 20);
        ctx.lineTo(tx + 4, ty + 20);
        ctx.closePath();
        ctx.fill();
      }
      // Spire
      ctx.fillRect(b.x + b.w * 0.5 - 2, topY - 82, 4, 24);
    }
  }

  // Nearer city rooftops with faint warm distant windows
  ctx.fillStyle = '#15152b';
  for (const b of SKYLINE_NEAR) {
    const topY = baseY - b.h;
    ctx.fillRect(b.x, topY, b.w, b.h + 48);
    if (b.eaves) {
      ctx.beginPath();
      ctx.moveTo(b.x - 18, topY + 12);
      ctx.lineTo(b.x + 12, topY - 12);
      ctx.lineTo(b.x + b.w - 12, topY - 12);
      ctx.lineTo(b.x + b.w + 18, topY + 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255, 198, 120, 0.22)';
    for (let wx = b.x + 18; wx < b.x + b.w - 22; wx += 28) {
      for (let wy = topY + 20; wy < baseY - 26; wy += 24) {
        if ((wx + wy) % 3 !== 0) {
          ctx.fillRect(wx, wy, 7, 10);
        }
      }
    }
    ctx.fillStyle = '#15152b';
  }
}

function drawLanternsAndPosts(ctx, t) {
  // Left & right rooftop timber posts
  ctx.fillStyle = '#241825';
  ctx.fillRect(28, 118, 22, STAGE.groundY - 118);
  ctx.fillRect(STAGE.width - 50, 118, 22, STAGE.groundY - 118);

  // Timber top cross-caps
  ctx.fillStyle = '#332030';
  ctx.fillRect(14, 118, 56, 12);
  ctx.fillRect(STAGE.width - 70, 118, 56, 12);

  // Festoon lantern ropes strung across rooftop
  ctx.strokeStyle = '#2b1c2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 134);
  ctx.quadraticCurveTo(320, 232, 640, 212);
  ctx.quadraticCurveTo(960, 232, STAGE.width - 42, 134);
  ctx.stroke();

  // Glowing hanging paper lanterns
  for (const lantern of LANTERN_POSITIONS) {
    const sway = Math.sin(t * 1.65 + lantern.phase) * 0.08;
    const s = lantern.scale;
    ctx.save();
    ctx.translate(lantern.x, lantern.y);
    ctx.rotate(sway);

    // Warm halo glow
    const glow = ctx.createRadialGradient(0, 24 * s, 4, 0, 24 * s, 94 * s);
    glow.addColorStop(0, 'rgba(255, 188, 92, 0.42)');
    glow.addColorStop(0.5, 'rgba(255, 118, 54, 0.14)');
    glow.addColorStop(1, 'rgba(255, 118, 54, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 24 * s, 94 * s, 0, Math.PI * 2);
    ctx.fill();

    // Hanging cord
    ctx.strokeStyle = '#2b1b26';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -14 * s);
    ctx.lineTo(0, 2 * s);
    ctx.stroke();

    // Lantern paper body
    const bodyGrad = ctx.createRadialGradient(0, 22 * s, 3, 0, 24 * s, 26 * s);
    bodyGrad.addColorStop(0, '#fff4c4');
    bodyGrad.addColorStop(0.55, lantern.tint);
    bodyGrad.addColorStop(1, '#a83424');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(0, 24 * s, 19 * s, 23 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#401820';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Horizontal lantern ribs
    ctx.strokeStyle = 'rgba(84, 24, 22, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 24 * s, 18 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Top & bottom wooden caps + swaying tassel
    ctx.fillStyle = '#26141d';
    ctx.fillRect(-10 * s, 0, 20 * s, 5 * s);
    ctx.fillRect(-9 * s, 44 * s, 18 * s, 5 * s);

    ctx.strokeStyle = '#d94d34';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 49 * s);
    ctx.lineTo(Math.sin(t * 2.4 + lantern.phase) * 3, 66 * s);
    ctx.stroke();

    ctx.restore();
  }
}

function drawRooftopArena(ctx) {
  const railTop = STAGE.groundY - 58;

  // Mid-background wooden rooftop balustrade railing
  ctx.fillStyle = '#231c30';
  ctx.fillRect(0, railTop, STAGE.width, 8);
  ctx.fillRect(0, STAGE.groundY - 14, STAGE.width, 14);
  for (let x = 24; x < STAGE.width; x += 68) {
    ctx.fillRect(x, railTop + 8, 10, 38);
  }
  // Subtle warm top rim light on railing from overhead lanterns
  ctx.fillStyle = 'rgba(255, 178, 102, 0.22)';
  ctx.fillRect(0, railTop, STAGE.width, 2);

  // Main rooftop slate floor
  const floorGrad = ctx.createLinearGradient(0, STAGE.groundY, 0, STAGE.height);
  floorGrad.addColorStop(0, '#2a273e');
  floorGrad.addColorStop(0.22, '#201e33');
  floorGrad.addColorStop(1, '#121120');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, STAGE.groundY, STAGE.width, STAGE.height - STAGE.groundY);

  // Subtle warm lantern glow pools on the slate tiles
  for (const lantern of LANTERN_POSITIONS) {
    const pool = ctx.createRadialGradient(lantern.x, STAGE.groundY + 18, 6, lantern.x, STAGE.groundY + 18, 115);
    pool.addColorStop(0, 'rgba(255, 166, 92, 0.14)');
    pool.addColorStop(1, 'rgba(255, 166, 92, 0)');
    ctx.fillStyle = pool;
    ctx.fillRect(lantern.x - 120, STAGE.groundY, 240, 75);
  }

  // Crisp slate rooftop edge lip
  ctx.fillStyle = '#474263';
  ctx.fillRect(0, STAGE.groundY - 2, STAGE.width, 5);
  ctx.fillStyle = 'rgba(255, 204, 148, 0.25)';
  ctx.fillRect(0, STAGE.groundY - 2, STAGE.width, 2);

  // Perspective floor tile lines so players immediately read distance & corners
  ctx.strokeStyle = 'rgba(130, 126, 172, 0.16)';
  ctx.lineWidth = 1.5;
  const center = STAGE.width * 0.5;
  for (let i = -8; i <= 8; i++) {
    const topX = center + i * 76;
    const botX = center + i * 114;
    ctx.beginPath();
    ctx.moveTo(topX, STAGE.groundY + 3);
    ctx.lineTo(botX, STAGE.height);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, STAGE.groundY + 42);
  ctx.lineTo(STAGE.width, STAGE.groundY + 42);
  ctx.moveTo(0, STAGE.groundY + 88);
  ctx.lineTo(STAGE.width, STAGE.groundY + 88);
  ctx.stroke();

  // Subtle corner boundary markers on rooftop floor
  ctx.fillStyle = 'rgba(255, 174, 96, 0.34)';
  ctx.fillRect(STAGE.leftWall - 4, STAGE.groundY + 3, 4, 24);
  ctx.fillRect(STAGE.rightWall, STAGE.groundY + 3, 4, 24);
}

function drawLimb(ctx, x1, y1, x2, y2, width, fill, outline = '#160d1c') {
  ctx.lineCap = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + 5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function computePose(fighter) {
  const t = fighter.animTime;
  const breath = Math.sin(t * 4.4) * 3.5;
  const walkCycle = Math.sin(t * 14);
  const move = fighter.state === 'attack' ? getMove(fighter, fighter.moveKey) : null;

  const pose = {
    bodyX: 0,
    bodyY: breath,
    lean: 0.08,
    hipY: -66,
    shoulderY: -120,
    headY: -144,
    frontFoot: [24, 0],
    backFoot: [-24, 0],
    frontHand: [36, -98],
    backHand: [-18, -94],
    attackArc: null,
    ward: false,
    koDown: false,
  };

  if (fighter.state === 'walk') {
    pose.lean = 0.16;
    pose.bodyY = Math.abs(walkCycle) * -5;
    pose.frontFoot = [16 + walkCycle * 22, Math.min(0, -walkCycle * 10)];
    pose.backFoot = [-16 - walkCycle * 22, Math.min(0, walkCycle * 10)];
    pose.frontHand = [34 - walkCycle * 10, -100];
    pose.backHand = [-16 + walkCycle * 10, -96];
  } else if (fighter.state === 'jump') {
    pose.lean = 0.14;
    pose.hipY = -74;
    pose.frontFoot = [22, -26];
    pose.backFoot = [-24, -18];
    pose.frontHand = [34, -118];
    pose.backHand = [-26, -112];
  } else if (fighter.state === 'block' || fighter.state === 'blockstun') {
    pose.lean = -0.14;
    pose.hipY = -52;
    pose.shoulderY = -100;
    pose.headY = -122;
    pose.frontFoot = [24, 0];
    pose.backFoot = [-28, 0];
    pose.frontHand = [34, -96];
    pose.backHand = [26, -84];
    pose.ward = true;
  } else if (fighter.state === 'hitstun') {
    const recoil = Math.min(1, fighter.stunFrames / 14);
    pose.lean = -0.38 * recoil - 0.12;
    pose.bodyX = -14 * recoil;
    pose.frontHand = [12, -112];
    pose.backHand = [-34, -104];
    pose.frontFoot = [16, 0];
    pose.backFoot = [-30, 0];
  } else if (fighter.state === 'knockdown' || fighter.state === 'ko') {
    pose.koDown = true;
  } else if (fighter.state === 'wakeup') {
    const rise = Math.min(1, fighter.stateFrame / 16);
    pose.hipY = -28 - rise * 38;
    pose.shoulderY = -56 - rise * 64;
    pose.headY = -76 - rise * 68;
    pose.frontHand = [24, pose.shoulderY + 24];
    pose.backHand = [-18, pose.shoulderY + 20];
  } else if (fighter.state === 'victory') {
    const pulse = Math.sin(t * 5) * 4;
    pose.lean = -0.06;
    pose.frontHand = [32, -158 + pulse];
    pose.backHand = [-28, -110 - pulse * 0.5];
    pose.frontFoot = [26, 0];
    pose.backFoot = [-22, 0];
  } else if (fighter.state === 'attack' && move) {
    const f = fighter.moveFrame;
    const inStartup = f < move.startup;
    const inActive = f >= move.startup && f < move.startup + move.active;
    const startupP = Math.min(1, f / Math.max(1, move.startup));
    const recP = Math.max(0, (f - move.startup - move.active) / Math.max(1, move.recovery));

    if (fighter.moveKey === 'jab') {
      if (inStartup) {
        pose.lean = -0.06;
        pose.frontHand = [10, -104];
      } else if (inActive) {
        pose.lean = 0.24;
        pose.bodyX = 12;
        pose.frontHand = [86, -106];
        pose.backHand = [-22, -96];
        pose.attackArc = 'jab';
      } else {
        pose.lean = 0.24 * (1 - recP);
        pose.frontHand = [86 - recP * 50, -106 + recP * 8];
      }
    } else if (fighter.moveKey === 'heavy') {
      if (inStartup) {
        pose.lean = -0.32 * startupP;
        pose.bodyX = -14 * startupP;
        pose.frontHand = [-26 * startupP, -114];
        pose.backHand = [-34, -92];
      } else if (inActive) {
        pose.lean = 0.34;
        pose.bodyX = 24;
        if (fighter.id === 'ember') {
          // High fiery Blaze Kick / Strike
          pose.frontFoot = [118, -92];
          pose.backFoot = [-14, 0];
          pose.frontHand = [54, -116];
          pose.backHand = [-38, -94];
        } else {
          // Broad storm-palm Tempest Cleave
          pose.frontHand = [122, -102];
          pose.backHand = [-30, -104];
          pose.frontFoot = [40, 0];
          pose.backFoot = [-34, 0];
        }
        pose.attackArc = 'heavy';
      } else {
        pose.lean = 0.3 * (1 - recP);
        pose.bodyX = 20 * (1 - recP);
        pose.frontHand = [90 - recP * 54, -102];
      }
    } else if (fighter.moveKey === 'sweep') {
      pose.hipY = -36;
      pose.shoulderY = -82;
      pose.headY = -104;
      if (inStartup) {
        pose.lean = -0.22;
        pose.frontFoot = [10, -6];
      } else if (inActive) {
        pose.lean = -0.28;
        pose.bodyX = 14;
        pose.frontFoot = [114, -12];
        pose.backFoot = [-24, 0];
        pose.frontHand = [-14, -66];
        pose.backHand = [-34, -50];
        pose.attackArc = 'sweep';
      } else {
        pose.frontFoot = [96 - recP * 72, -6 * (1 - recP)];
      }
    } else if (fighter.moveKey === 'special') {
      if (inStartup) {
        pose.lean = -0.28;
        pose.bodyX = -10;
        pose.frontHand = [-12, -96];
        pose.backHand = [-24, -104];
      } else if (inActive) {
        pose.lean = 0.28;
        pose.bodyX = 18;
        pose.frontHand = [78, -96];
        pose.backHand = [62, -104];
        pose.attackArc = 'special';
      } else {
        pose.lean = 0.22 * (1 - recP);
        pose.frontHand = [72 - recP * 38, -96];
        pose.backHand = [54 - recP * 70, -102];
      }
    }
  }

  return pose;
}

function drawEmber(ctx, fighter, pose) {
  const c = fighter.def.colors;
  const flash = fighter.flashFrames > 0 && fighter.flashFrames % 2 === 0;
  const tunicColor = flash ? '#ffffff' : c.primary;
  const trimColor = flash ? '#fff6cc' : c.accent;
  const pantsColor = flash ? '#ffd8d0' : c.dark;
  const skinColor = flash ? '#ffffff' : c.skin;

  if (pose.koDown) {
    // Sprawled defeated Ember on the rooftop
    ctx.save();
    ctx.translate(0, -16);
    drawLimb(ctx, -56, 2, -16, -2, 13, pantsColor);
    drawLimb(ctx, -50, 8, -10, 4, 13, pantsColor);
    drawLimb(ctx, -16, 0, 26, -4, 18, tunicColor);
    drawLimb(ctx, 14, -6, 46, 8, 10, skinColor);
    // Head + flickering low embers
    ctx.fillStyle = '#160d1c';
    ctx.beginPath();
    ctx.arc(40, -6, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(40, -6, 13.5, 0, Math.PI * 2);
    ctx.fill();
    // Trailing flame hair on floor
    ctx.fillStyle = c.secondary;
    ctx.beginPath();
    ctx.moveTo(46, -16);
    ctx.quadraticCurveTo(72, -18, 80, -4);
    ctx.quadraticCurveTo(64, 4, 48, 2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(pose.bodyX, pose.bodyY);

  // Flowing crimson-gold silk scarf trailing behind neck
  const scarfX = -10;
  const scarfY = pose.shoulderY + 6;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#160d1c';
  ctx.lineWidth = 17;
  ctx.beginPath();
  ctx.moveTo(scarfX, scarfY);
  const s1x = scarfX - 38;
  const s1y = scarfY + 8 + Math.sin(fighter.scarfPhase) * 11;
  const s2x = scarfX - 78;
  const s2y = scarfY + 18 + Math.sin(fighter.scarfPhase - 1.3) * 15;
  ctx.quadraticCurveTo(s1x, s1y, s2x, s2y);
  ctx.stroke();

  const scarfGrad = ctx.createLinearGradient(scarfX, scarfY, s2x, s2y);
  scarfGrad.addColorStop(0, flash ? '#ffffff' : '#ff4d2e');
  scarfGrad.addColorStop(0.65, flash ? '#fff2b2' : '#ff9933');
  scarfGrad.addColorStop(1, '#ffe47a');
  ctx.strokeStyle = scarfGrad;
  ctx.lineWidth = 11.5;
  ctx.beginPath();
  ctx.moveTo(scarfX, scarfY);
  ctx.quadraticCurveTo(s1x, s1y, s2x, s2y);
  ctx.stroke();
  ctx.restore();

  // Back leg & back arm
  drawLimb(ctx, -6, pose.hipY, pose.backFoot[0], pose.backFoot[1] - 6, 13, pantsColor);
  drawLimb(ctx, -6, pose.shoulderY + 8, pose.backHand[0], pose.backHand[1], 10, skinColor);

  // Slim athletic crimson flame-dancer tunic torso
  const shoulderX = pose.lean * 42;
  const hipX = 0;
  ctx.fillStyle = tunicColor;
  ctx.strokeStyle = '#160d1c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 15, pose.shoulderY);
  ctx.lineTo(shoulderX + 16, pose.shoulderY + 2);
  ctx.lineTo(hipX + 14, pose.hipY + 12);
  ctx.lineTo(hipX - 16, pose.hipY + 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold diagonal chest trim & waist sash
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 12, pose.shoulderY + 6);
  ctx.lineTo(hipX + 11, pose.hipY + 2);
  ctx.stroke();
  ctx.fillStyle = c.secondary;
  ctx.fillRect(hipX - 15, pose.hipY - 4, 30, 8);

  // Front leg with fiery shin wrap
  drawLimb(ctx, 6, pose.hipY, pose.frontFoot[0], pose.frontFoot[1] - 6, 13.5, pantsColor);
  drawLimb(ctx, (6 + pose.frontFoot[0]) * 0.5, (pose.hipY + pose.frontFoot[1]) * 0.5, pose.frontFoot[0], pose.frontFoot[1] - 6, 10, c.secondary, '#4a141c');

  // Head
  const headX = shoulderX + pose.lean * 18;
  const headY = pose.headY;
  ctx.fillStyle = '#160d1c';
  ctx.beginPath();
  ctx.arc(headX, headY, 18.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(headX, headY, 15, 0, Math.PI * 2);
  ctx.fill();

  // Fierce eye + gold headband
  ctx.fillStyle = '#240f17';
  ctx.fillRect(headX + 4, headY - 4, 6, 3.2);
  ctx.fillStyle = c.accent;
  ctx.fillRect(headX - 15, headY - 11, 30, 4.5);

  // Animated flickering flame hair crown!
  const f1 = Math.sin(fighter.animTime * 11) * 5;
  const f2 = Math.cos(fighter.animTime * 14) * 5;
  ctx.fillStyle = '#160d1c';
  ctx.beginPath();
  ctx.moveTo(headX - 17, headY - 6);
  ctx.quadraticCurveTo(headX - 30, headY - 34 + f1, headX - 6, headY - 48 + f2);
  ctx.quadraticCurveTo(headX + 8, headY - 56 - f1, headX + 18, headY - 36 + f2);
  ctx.quadraticCurveTo(headX + 26, headY - 22, headX + 14, headY - 8);
  ctx.closePath();
  ctx.fill();

  const hairGrad = ctx.createLinearGradient(headX, headY - 52, headX, headY - 6);
  hairGrad.addColorStop(0, '#fff394');
  hairGrad.addColorStop(0.45, '#ff8e2b');
  hairGrad.addColorStop(1, '#d9281e');
  ctx.fillStyle = hairGrad;
  ctx.beginPath();
  ctx.moveTo(headX - 14, headY - 8);
  ctx.quadraticCurveTo(headX - 24, headY - 30 + f1, headX - 5, headY - 44 + f2);
  ctx.quadraticCurveTo(headX + 7, headY - 50 - f1, headX + 15, headY - 33 + f2);
  ctx.quadraticCurveTo(headX + 21, headY - 20, headX + 12, headY - 9);
  ctx.closePath();
  ctx.fill();

  // Front arm + glowing flame bracer
  drawLimb(ctx, shoulderX + 6, pose.shoulderY + 8, pose.frontHand[0], pose.frontHand[1], 11, skinColor);
  ctx.fillStyle = c.accent;
  ctx.strokeStyle = '#c42e1b';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(pose.frontHand[0], pose.frontHand[1], 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle flame aura around hands during idle, victory, or attacks
  if (fighter.state === 'idle' || fighter.state === 'victory' || fighter.state === 'attack') {
    const auraR = fighter.state === 'idle' ? 20 : 30;
    const aura = ctx.createRadialGradient(pose.frontHand[0], pose.frontHand[1], 2, pose.frontHand[0], pose.frontHand[1], auraR);
    aura.addColorStop(0, 'rgba(255, 240, 140, 0.85)');
    aura.addColorStop(0.5, 'rgba(255, 114, 38, 0.45)');
    aura.addColorStop(1, 'rgba(255, 114, 38, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(pose.frontHand[0], pose.frontHand[1], auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawGale(ctx, fighter, pose) {
  const c = fighter.def.colors;
  const flash = fighter.flashFrames > 0 && fighter.flashFrames % 2 === 0;
  const robeColor = flash ? '#ffffff' : c.primary;
  const deepRobe = flash ? '#d4f7fa' : c.cloth;
  const trimColor = flash ? '#ffffff' : c.secondary;
  const skinColor = flash ? '#ffffff' : c.skin;

  if (pose.koDown) {
    // Downed broad storm-monk on rooftop tiles + tilted conical kasa hat beside him
    ctx.save();
    ctx.translate(0, -16);
    drawLimb(ctx, -60, 4, -14, -2, 16, c.dark);
    drawLimb(ctx, -54, 10, -8, 6, 15, c.dark);
    // Broad downed robe torso
    ctx.fillStyle = robeColor;
    ctx.strokeStyle = '#121a26';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(6, -4, 34, 18, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawLimb(ctx, 18, -6, 52, 8, 12, skinColor);

    // Head on rooftop
    ctx.fillStyle = '#121a26';
    ctx.beginPath();
    ctx.arc(46, -8, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(46, -8, 13, 0, Math.PI * 2);
    ctx.fill();

    // Tilted bamboo kasa hat fallen beside Gale
    ctx.save();
    ctx.translate(82, 4);
    ctx.rotate(0.46);
    ctx.fillStyle = '#d4b47c';
    ctx.strokeStyle = '#1c1821';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-36, 4);
    ctx.quadraticCurveTo(0, -24, 36, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(pose.bodyX, pose.bodyY);

  const shoulderX = pose.lean * 38;
  const headX = shoulderX + pose.lean * 14;
  const headY = pose.headY;

  // Flowing teal hat ribbon streamers behind Gale
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#121c29';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(headX - 18, headY - 6);
  ctx.quadraticCurveTo(
    headX - 48,
    headY + 12 + Math.sin(fighter.scarfPhase) * 10,
    headX - 78,
    headY + 26 + Math.sin(fighter.scarfPhase - 1.1) * 13
  );
  ctx.stroke();

  ctx.strokeStyle = flash ? '#ffffff' : c.secondary;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(headX - 18, headY - 6);
  ctx.quadraticCurveTo(
    headX - 48,
    headY + 12 + Math.sin(fighter.scarfPhase) * 10,
    headX - 78,
    headY + 26 + Math.sin(fighter.scarfPhase - 1.1) * 13
  );
  ctx.stroke();
  ctx.restore();

  // Back leg & arm
  drawLimb(ctx, -8, pose.hipY, pose.backFoot[0], pose.backFoot[1] - 6, 16, c.dark);
  drawLimb(ctx, shoulderX - 14, pose.shoulderY + 10, pose.backHand[0], pose.backHand[1], 13, deepRobe);

  // Broad storm-monk robe & flowing lower hakama skirt
  ctx.fillStyle = deepRobe;
  ctx.strokeStyle = '#121a26';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-22, pose.hipY - 2);
  ctx.lineTo(22, pose.hipY - 2);
  ctx.lineTo(30, pose.hipY + 34);
  ctx.lineTo(-32, pose.hipY + 34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Broad shouldered upper monk robe
  ctx.fillStyle = robeColor;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 25, pose.shoulderY - 2);
  ctx.lineTo(shoulderX + 25, pose.shoulderY);
  ctx.lineTo(21, pose.hipY + 8);
  ctx.lineTo(-22, pose.hipY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp jade/cyan collar lapel & waist sash
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 12, pose.shoulderY + 2);
  ctx.lineTo(6, pose.hipY - 2);
  ctx.stroke();

  ctx.fillStyle = c.accent;
  ctx.fillRect(-22, pose.hipY - 6, 44, 9);

  // Heavy monk prayer-bead bandolier across chest
  for (let i = 0; i < 6; i++) {
    const tBead = i / 5;
    const bx = shoulderX - 14 + tBead * 28;
    const by = pose.shoulderY + 10 + tBead * (pose.hipY - pose.shoulderY - 12);
    ctx.fillStyle = '#3d261e';
    ctx.strokeStyle = '#d9b574';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(bx, by, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Front leg
  drawLimb(ctx, 8, pose.hipY + 4, pose.frontFoot[0], pose.frontFoot[1] - 6, 16, c.dark);

  // Head beneath hat brim
  ctx.fillStyle = '#121a26';
  ctx.beginPath();
  ctx.arc(headX, headY + 2, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skinColor;
  ctx.beginPath();
  ctx.arc(headX, headY + 2, 14, 0, Math.PI * 2);
  ctx.fill();

  // Calm focused eye peeking under hat shadow
  ctx.fillStyle = '#10222e';
  ctx.fillRect(headX + 3, headY, 6, 3);

  // Wide iconic conical woven bamboo kasa hat!
  const hatGrad = ctx.createLinearGradient(headX, headY - 38, headX, headY - 2);
  hatGrad.addColorStop(0, '#f0d8a3');
  hatGrad.addColorStop(0.55, '#c9a366');
  hatGrad.addColorStop(1, '#7d5f3b');
  ctx.fillStyle = hatGrad;
  ctx.strokeStyle = '#121a26';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(headX - 46, headY - 2);
  ctx.quadraticCurveTo(headX, headY - 40, headX + 46, headY - 2);
  ctx.quadraticCurveTo(headX, headY + 6, headX - 46, headY - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Teal band around hat crown
  ctx.strokeStyle = c.secondary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(headX - 24, headY - 12);
  ctx.quadraticCurveTo(headX, headY - 18, headX + 24, headY - 12);
  ctx.stroke();

  // Front arm with wide storm sleeve & glowing wind-wrapped fist
  drawLimb(ctx, shoulderX + 12, pose.shoulderY + 10, pose.frontHand[0], pose.frontHand[1], 14, robeColor);
  ctx.fillStyle = c.accent;
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(pose.frontHand[0], pose.frontHand[1], 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle swirling storm-wind halo around Gale's palm
  if (fighter.state === 'idle' || fighter.state === 'victory' || fighter.state === 'attack') {
    const windR = fighter.state === 'idle' ? 19 : 28;
    const windGlow = ctx.createRadialGradient(pose.frontHand[0], pose.frontHand[1], 2, pose.frontHand[0], pose.frontHand[1], windR);
    windGlow.addColorStop(0, 'rgba(220, 254, 255, 0.78)');
    windGlow.addColorStop(0.55, 'rgba(70, 226, 235, 0.36)');
    windGlow.addColorStop(1, 'rgba(70, 226, 235, 0)');
    ctx.fillStyle = windGlow;
    ctx.beginPath();
    ctx.arc(pose.frontHand[0], pose.frontHand[1], windR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawAttackArc(ctx, fighter, pose) {
  if (!pose.attackArc) return;
  const isEmber = fighter.id === 'ember';
  const primary = isEmber ? 'rgba(255, 118, 38, 0.85)' : 'rgba(62, 224, 235, 0.85)';
  const core = isEmber ? 'rgba(255, 244, 176, 0.95)' : 'rgba(226, 253, 255, 0.95)';

  ctx.save();
  ctx.lineCap = 'round';
  if (pose.attackArc === 'jab') {
    ctx.strokeStyle = primary;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(36, -104);
    ctx.lineTo(104, -104);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(46, -104);
    ctx.lineTo(108, -104);
    ctx.stroke();
  } else if (pose.attackArc === 'heavy') {
    ctx.strokeStyle = primary;
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.arc(36, -86, 108, -1.05, 0.42);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(38, -86, 110, -0.92, 0.35);
    ctx.stroke();
  } else if (pose.attackArc === 'sweep') {
    ctx.strokeStyle = primary;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.ellipse(54, -22, 82, 16, 0, -0.3, Math.PI * 0.65);
    ctx.stroke();
    ctx.strokeStyle = core;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(56, -22, 82, 14, 0, -0.2, Math.PI * 0.55);
    ctx.stroke();
  } else if (pose.attackArc === 'special') {
    const burst = ctx.createRadialGradient(84, -98, 4, 84, -98, 42);
    burst.addColorStop(0, core);
    burst.addColorStop(0.5, primary);
    burst.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = burst;
    ctx.beginPath();
    ctx.arc(84, -98, 42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBlockWard(ctx, fighter) {
  const pulse = fighter.blockFlashFrames > 0 ? 1.18 : 1.0;
  const alpha = fighter.blockFlashFrames > 0 ? 0.92 : 0.62;
  ctx.save();
  ctx.strokeStyle = fighter.def.colors.ward;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = fighter.blockFlashFrames > 0 ? 8 : 5;
  ctx.beginPath();
  ctx.arc(22, -78, 56 * pulse, -0.95, 0.95);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = alpha * 0.7;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(26, -78, 50 * pulse, -0.82, 0.82);
  ctx.stroke();
  ctx.restore();
}

function drawFighter(ctx, fighter) {
  // Wake-up invulnerability blink
  if (fighter.invulnFrames > 0 && Math.floor(fighter.invulnFrames / 3) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.55;
  } else {
    ctx.save();
  }

  // Ground contact shadow + subtle elemental ground rim (scales cleanly with jump height)
  const airHeight = Math.max(0, STAGE.groundY - fighter.y);
  const shadowScale = Math.max(0.35, 1 - airHeight / 340);
  ctx.fillStyle = 'rgba(7, 6, 16, 0.58)';
  ctx.beginPath();
  ctx.ellipse(fighter.x, STAGE.groundY + 6, 58 * shadowScale, 13 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const rimColor = fighter.id === 'ember' ? 'rgba(255, 118, 42, 0.24)' : 'rgba(66, 224, 235, 0.22)';
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(fighter.x, STAGE.groundY + 6, 62 * shadowScale, 15 * shadowScale, 0, 0, Math.PI * 2);
  ctx.stroke();

  const HERO_SCALE = 1.22;
  const pose = computePose(fighter);
  ctx.translate(fighter.x, fighter.y);
  ctx.scale(fighter.facing * HERO_SCALE, HERO_SCALE);

  if (fighter.id === 'ember') {
    drawEmber(ctx, fighter, pose);
  } else {
    drawGale(ctx, fighter, pose);
  }

  drawAttackArc(ctx, fighter, pose);
  if (pose.ward) {
    drawBlockWard(ctx, fighter);
  }

  ctx.restore();
}

function drawProjectiles(ctx, state) {
  for (const p of state.projectiles) {
    const isEmber = p.fighterId === 'ember';
    ctx.save();

    // Motion ribbon trail
    for (let i = 0; i < p.trail.length; i++) {
      const pt = p.trail[i];
      const frac = (i + 1) / (p.trail.length + 1);
      ctx.fillStyle = isEmber
        ? `rgba(255, 122, 36, ${(frac * 0.42).toFixed(3)})`
        : `rgba(74, 232, 240, ${(frac * 0.4).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, p.radius * frac * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(p.x, p.y);
    ctx.scale(p.facing, 1);

    if (isEmber) {
      // Swirling Lantern Fireball
      const glow = ctx.createRadialGradient(0, 0, 6, 0, 0, p.radius * 2.3);
      glow.addColorStop(0, 'rgba(255, 248, 196, 0.95)');
      glow.addColorStop(0.35, 'rgba(255, 126, 36, 0.78)');
      glow.addColorStop(0.7, 'rgba(220, 42, 28, 0.3)');
      glow.addColorStop(1, 'rgba(220, 42, 28, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.3, 0, Math.PI * 2);
      ctx.fill();

      // Flame teardrop body + trailing tongues
      ctx.fillStyle = '#ff6b22';
      ctx.beginPath();
      ctx.moveTo(p.radius * 1.1, 0);
      ctx.quadraticCurveTo(6, -p.radius * 1.15, -p.radius * 1.9, -p.radius * 0.45);
      ctx.quadraticCurveTo(-p.radius * 1.2, 0, -p.radius * 1.9, p.radius * 0.45);
      ctx.quadraticCurveTo(6, p.radius * 1.15, p.radius * 1.1, 0);
      ctx.closePath();
      ctx.fill();

      // White-hot inner core
      ctx.fillStyle = '#fff7c2';
      ctx.beginPath();
      ctx.arc(4, 0, p.radius * 0.56, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Razor Cyan Squall Crescent
      const glow = ctx.createRadialGradient(0, 0, 8, 0, 0, p.radius * 2.4);
      glow.addColorStop(0, 'rgba(226, 254, 255, 0.92)');
      glow.addColorStop(0.42, 'rgba(66, 224, 235, 0.72)');
      glow.addColorStop(1, 'rgba(24, 124, 160, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 2.4, 0, Math.PI * 2);
      ctx.fill();

      // Outer razor crescent wave
      ctx.fillStyle = '#4be5f0';
      ctx.beginPath();
      ctx.arc(-8, 0, p.radius * 1.28, -1.2, 1.2);
      ctx.quadraticCurveTo(10, 0, -8 + Math.cos(-1.2) * p.radius * 1.28, Math.sin(-1.2) * p.radius * 1.28);
      ctx.closePath();
      ctx.fill();

      // Inner bright core crescent
      ctx.strokeStyle = '#e8ffff';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-6, 0, p.radius * 1.05, -0.96, 0.96);
      ctx.stroke();

      // Trailing wind streaks
      ctx.strokeStyle = 'rgba(164, 250, 255, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-14, -18);
      ctx.lineTo(-56, -12);
      ctx.moveTo(-18, 0);
      ctx.lineTo(-68, 0);
      ctx.moveTo(-14, 18);
      ctx.lineTo(-56, 12);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawSparksAndParticles(ctx, state) {
  // Ambient dusk lantern embers
  for (const em of state.ambientEmbers) {
    ctx.fillStyle = `rgba(255, 186, 102, ${em.alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(em.x, em.y, em.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Impact sparks & shockwave rings
  for (const s of state.sparks) {
    const p = s.age / s.maxAge;
    const alpha = Math.max(0, 1 - p);
    const radius = s.radius * (0.45 + p * 0.9);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalAlpha = alpha;

    if (s.kind === 'block') {
      // Crisp geometric guard chevron/diamond spark
      ctx.strokeStyle = s.colorPrimary;
      ctx.lineWidth = 5 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(radius * 0.7, 0);
      ctx.lineTo(0, radius);
      ctx.lineTo(-radius * 0.7, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 11 * (1 - p), 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Expanding shockwave ring
      ctx.strokeStyle = s.colorPrimary;
      ctx.lineWidth = (s.kind === 'heavy' || s.kind === 'clash' ? 7 : 4.5) * (1 - p * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Multi-ray starburst rays
      const rays = s.kind === 'heavy' || s.kind === 'clash' ? 10 : 7;
      ctx.rotate(s.rotation);
      for (let i = 0; i < rays; i++) {
        const ang = (Math.PI * 2 * i) / rays;
        const inner = radius * 0.2;
        const outer = radius * (i % 2 === 0 ? 1.35 : 0.92);
        ctx.strokeStyle = i % 2 === 0 ? '#ffffff' : s.colorAccent;
        ctx.lineWidth = i % 2 === 0 ? 4.5 : 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * inner, Math.sin(ang) * inner);
        ctx.lineTo(Math.cos(ang) * outer, Math.sin(ang) * outer);
        ctx.stroke();
      }

      // Bright impact core flash
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 18 * (1 - p * 0.7), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Particles
  for (const pt of state.particles) {
    const alpha = Math.max(0, 1 - pt.age / pt.maxAge);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Floating combat callouts (combo / guard / clash)
  for (const ft of state.floatingTexts) {
    const alpha = Math.min(1, (1 - ft.age / ft.maxAge) * 1.5);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '900 26px "Trebuchet MS", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#140c1c';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

export function renderFrame(ctx, state) {
  ctx.save();
  ctx.clearRect(0, 0, STAGE.width, STAGE.height);

  // Apply crisp screen shake offset on hits/KO
  ctx.translate(Math.round(state.shakeX), Math.round(state.shakeY));

  drawSkyAndMoon(ctx, state.stageTime);
  drawSkyline(ctx);
  drawLanternsAndPosts(ctx, state.stageTime);
  drawRooftopArena(ctx);

  // Draw fighters (draw attacking fighter on top so strikes read clearly)
  const [f1, f2] = state.fighters;
  if (f2.state === 'attack' && f1.state !== 'attack') {
    drawFighter(ctx, f1);
    drawFighter(ctx, f2);
  } else {
    drawFighter(ctx, f2);
    drawFighter(ctx, f1);
  }

  drawProjectiles(ctx, state);
  drawSparksAndParticles(ctx, state);

  // Subtle warm atmospheric vignette at outer edges
  const vig = ctx.createRadialGradient(
    STAGE.width * 0.5,
    STAGE.height * 0.48,
    STAGE.width * 0.34,
    STAGE.width * 0.5,
    STAGE.height * 0.5,
    STAGE.width * 0.65
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(9, 7, 18, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(-20, -20, STAGE.width + 40, STAGE.height + 40);

  ctx.restore();
}
