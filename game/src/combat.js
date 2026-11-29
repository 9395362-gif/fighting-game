// Core fighting-game combat engine: hitboxes, damage, blocking/chip, hitstop, corners, meter, and KO logic.

import { createFighter, getMove, PHYSICS, STAGE, totalMoveFrames } from './fighters.js';

export function createSeededRng(seed = 1) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMatchState(seed = 1, p2IsCpu = false) {
  const rng = createSeededRng(seed);
  const fighters = [
    createFighter('ember', 0, 390, 1),
    createFighter('gale', 1, 890, -1),
  ];

  const ambientEmbers = [];
  for (let i = 0; i < 28; i++) {
    ambientEmbers.push({
      x: rng() * STAGE.width,
      y: 120 + rng() * (STAGE.groundY - 140),
      vx: -14 - rng() * 20,
      vy: -12 - rng() * 18,
      size: 1.4 + rng() * 2.4,
      alpha: 0.25 + rng() * 0.55,
      phase: rng() * Math.PI * 2,
    });
  }

  return {
    phase: 'title', // title | intro | fight | roundEnd | matchEnd
    phaseFrames: 0,
    roundNumber: 1,
    timer: PHYSICS.roundSeconds,
    timerSubTicks: 0,
    p2IsCpu,
    winnerSlot: null,
    roundWinnerSlot: null,
    koReason: '',
    fighters,
    projectiles: [],
    sparks: [],
    particles: [],
    floatingTexts: [],
    ambientEmbers,
    hitstopFrames: 0,
    koSlowMoFrames: 0,
    slowMoDivider: 0,
    shakeIntensity: 0,
    shakeX: 0,
    shakeY: 0,
    stageTime: 0,
    rng,
    frozenShot: null,
  };
}

export function resetRoundPositions(state) {
  const [p1, p2] = state.fighters;
  const p1Wins = p1.roundsWon;
  const p2Wins = p2.roundsWon;

  state.fighters[0] = createFighter('ember', 0, 390, 1);
  state.fighters[1] = createFighter('gale', 1, 890, -1);
  state.fighters[0].roundsWon = p1Wins;
  state.fighters[1].roundsWon = p2Wins;

  state.projectiles = [];
  state.sparks = [];
  state.particles = [];
  state.floatingTexts = [];
  state.timer = PHYSICS.roundSeconds;
  state.timerSubTicks = 0;
  state.hitstopFrames = 0;
  state.koSlowMoFrames = 0;
  state.slowMoDivider = 0;
  state.shakeIntensity = 0;
  state.shakeX = 0;
  state.shakeY = 0;
  state.roundWinnerSlot = null;
  state.koReason = '';
}

export function resetFullMatch(state, p2IsCpu = state.p2IsCpu) {
  state.p2IsCpu = p2IsCpu;
  state.roundNumber = 1;
  state.winnerSlot = null;
  state.fighters[0].roundsWon = 0;
  state.fighters[1].roundsWon = 0;
  resetRoundPositions(state);
}

export function getHurtbox(fighter) {
  const isCrouching = fighter.state === 'block' || (fighter.state === 'attack' && fighter.moveKey === 'sweep');
  const isDown = fighter.state === 'knockdown' || fighter.state === 'ko';
  const height = isDown ? 42 : isCrouching ? fighter.def.crouchHeight : fighter.def.standHeight;
  const width = isDown ? 116 : fighter.def.width;
  return {
    x: fighter.x - width * 0.5,
    y: fighter.y - height,
    w: width,
    h: height,
  };
}

export function getAttackHitbox(fighter) {
  if (fighter.state !== 'attack' || !fighter.moveKey) return null;
  const move = getMove(fighter, fighter.moveKey);
  if (!move || move.projectile) return null;
  const inActive = fighter.moveFrame >= move.startup && fighter.moveFrame < move.startup + move.active;
  if (!inActive) return null;

  const startX = fighter.x + fighter.facing * 20;
  const boxX = fighter.facing === 1 ? startX : startX - move.reach;
  return {
    x: boxX,
    y: fighter.y + move.hitYOffset - move.hitHeight * 0.5,
    w: move.reach,
    h: move.hitHeight,
    move,
  };
}

function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function spawnHitSpark(state, x, y, kind, colorPrimary, colorAccent) {
  state.sparks.push({
    x,
    y,
    kind, // 'hit' | 'heavy' | 'block' | 'clash'
    colorPrimary,
    colorAccent,
    age: 0,
    maxAge: kind === 'heavy' || kind === 'clash' ? 18 : kind === 'block' ? 13 : 12,
    radius: kind === 'heavy' ? 68 : kind === 'clash' ? 76 : kind === 'block' ? 46 : 42,
    rotation: state.rng() * Math.PI,
  });

  const count = kind === 'heavy' || kind === 'clash' ? 18 : kind === 'block' ? 10 : 12;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (state.rng() - 0.5) * 0.45;
    const speed = (kind === 'heavy' ? 280 : 190) + state.rng() * 260;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      size: (kind === 'heavy' ? 5 : 3.5) + state.rng() * 3.5,
      color: i % 2 === 0 ? colorAccent : colorPrimary,
      age: 0,
      maxAge: 16 + Math.floor(state.rng() * 14),
      gravity: 520,
    });
  }
}

export function spawnDust(state, x, y, dir = 0, count = 7) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: x + (state.rng() - 0.5) * 34,
      y: y - 4 - state.rng() * 10,
      vx: dir * 65 + (state.rng() - 0.5) * 140,
      vy: -35 - state.rng() * 95,
      size: 4 + state.rng() * 5,
      color: 'rgba(182, 174, 204, 0.55)',
      age: 0,
      maxAge: 18 + Math.floor(state.rng() * 12),
      gravity: 160,
    });
  }
}

export function spawnFloatingText(state, x, y, text, color = '#ffe588') {
  state.floatingTexts.push({
    x,
    y,
    text,
    color,
    age: 0,
    maxAge: 42,
  });
}

function addMeter(fighter, amount) {
  fighter.meter = Math.max(0, Math.min(PHYSICS.maxMeter, fighter.meter + amount));
}

function applyPushbackWithCorner(attacker, defender, pushVelocity, pushDir) {
  const margin = 44;
  const nearLeftCorner = pushDir < 0 && defender.x <= STAGE.leftWall + margin;
  const nearRightCorner = pushDir > 0 && defender.x >= STAGE.rightWall - margin;

  if (nearLeftCorner || nearRightCorner) {
    // Transfer pushback onto attacker when defender is cornered
    defender.vx = pushDir * pushVelocity * 0.2;
    if (attacker) {
      attacker.vx = -pushDir * pushVelocity * 0.85;
    }
  } else {
    defender.vx = pushDir * pushVelocity;
    if (attacker && attacker.grounded) {
      attacker.vx = -pushDir * pushVelocity * 0.16;
    }
  }
}

function canFighterAct(fighter) {
  return fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'block' || fighter.state === 'jump';
}

function isBlockingAttack(defender, incomingDir) {
  if (!defender.grounded) return false;
  if (defender.state !== 'block' && defender.state !== 'blockstun') return false;
  // Must face the incoming attack direction (incomingDir is attacker's facing)
  return defender.facing === -incomingDir;
}

function startMove(state, fighter, moveKey, audio) {
  const move = getMove(fighter, moveKey);
  if (!move) return false;
  if (move.meterCost && fighter.meter < move.meterCost) return false;
  if (!fighter.grounded && moveKey === 'sweep') return false;
  if (!fighter.grounded && moveKey === 'special') return false;

  if (move.meterCost) {
    fighter.meter -= move.meterCost;
  } else {
    addMeter(fighter, 2);
  }

  fighter.state = 'attack';
  fighter.stateFrame = 0;
  fighter.moveKey = moveKey;
  fighter.moveFrame = 0;
  fighter.moveHasHit = false;
  fighter.projectileSpawned = false;
  if (fighter.grounded && move.lunge) {
    fighter.vx = fighter.facing * move.lunge;
  }

  if (audio) {
    if (move.projectile) audio.playSpecialLaunch(fighter.id);
    else audio.playWhoosh(moveKey === 'heavy' || moveKey === 'sweep');
  }
  return true;
}

function resolveHit(state, attacker, defender, move, moveKey, hitX, hitY, incomingDir, audio) {
  const blocked = isBlockingAttack(defender, incomingDir);
  const attackerColors = attacker ? attacker.def.colors : { primary: '#ff9233', accent: '#ffe074' };

  if (blocked) {
    const chip = Math.min(move.chip, Math.max(0, defender.health - 1));
    defender.health = Math.max(1, defender.health - chip);
    defender.state = 'blockstun';
    defender.stunFrames = move.blockstun;
    defender.blockFlashFrames = 10;
    defender.comboCount = 0;

    if (attacker) addMeter(attacker, Math.ceil(move.meterGain * 0.45));
    addMeter(defender, 6);

    applyPushbackWithCorner(attacker, defender, move.blockPushback, incomingDir);
    state.hitstopFrames = Math.max(state.hitstopFrames, move.blockstop);
    state.shakeIntensity = Math.max(state.shakeIntensity, 4);
    spawnHitSpark(state, hitX, hitY, 'block', defender.def.colors.ward, '#ffffff');
    spawnFloatingText(state, hitX, hitY - 42, 'GUARD', '#a8f2ff');
    if (audio) audio.playBlock();
    return;
  }

  // Clean hit! Apply combo scaling if defender was already in hitstun
  const wasInStun = defender.state === 'hitstun';
  const comboNum = wasInStun ? defender.comboCount + 1 : 1;
  defender.comboCount = comboNum;
  defender.comboTimer = 46;

  const scale = comboNum === 1 ? 1.0 : comboNum === 2 ? 0.85 : 0.7;
  const dmg = Math.max(1, Math.round(move.damage * scale));
  defender.health = Math.max(0, defender.health - dmg);
  defender.flashFrames = 10;

  if (attacker) addMeter(attacker, move.meterGain);
  addMeter(defender, 9);

  const isHeavy = moveKey === 'heavy' || moveKey === 'special';
  const isKO = defender.health <= 0;

  if (isKO) {
    defender.state = 'ko';
    defender.vx = incomingDir * 390;
    defender.vy = -340;
    defender.grounded = false;
    defender.hatTilt = incomingDir * 1.1;
    state.hitstopFrames = 14;
    state.koSlowMoFrames = 46;
    state.shakeIntensity = 18;
    spawnHitSpark(state, hitX, hitY, 'heavy', attackerColors.primary, attackerColors.accent);
    spawnDust(state, defender.x, STAGE.groundY, incomingDir, 12);
    if (audio) audio.playKO();
    finishRound(state, attacker ? attacker.slot : 1 - defender.slot, 'K.O.!', audio);
    return;
  }

  if (move.knockdown) {
    defender.state = 'knockdown';
    defender.stateFrame = 0;
    defender.stunFrames = 42;
    defender.vx = incomingDir * move.pushback;
    defender.vy = -310;
    defender.grounded = false;
    spawnDust(state, defender.x, STAGE.groundY, incomingDir, 9);
  } else {
    defender.state = 'hitstun';
    defender.stateFrame = 0;
    defender.stunFrames = move.hitstun;
    applyPushbackWithCorner(attacker, defender, move.pushback, incomingDir);
    if (!defender.grounded) {
      defender.vy = -210;
    }
  }

  state.hitstopFrames = Math.max(state.hitstopFrames, move.hitstop);
  state.shakeIntensity = Math.max(state.shakeIntensity, isHeavy ? 11 : 5);
  spawnHitSpark(state, hitX, hitY, isHeavy ? 'heavy' : 'hit', attackerColors.primary, attackerColors.accent);

  if (comboNum >= 2) {
    spawnFloatingText(state, hitX, hitY - 46, `${comboNum} HITS!`, '#ffe169');
  }
  if (audio) audio.playHit(moveKey);
}

export function finishRound(state, winnerSlot, reason, audio) {
  if (state.phase === 'roundEnd' || state.phase === 'matchEnd') return;
  state.roundWinnerSlot = winnerSlot;
  state.koReason = reason;
  state.phase = 'roundEnd';
  state.phaseFrames = 0;

  if (winnerSlot !== null) {
    const winner = state.fighters[winnerSlot];
    winner.roundsWon += 1;
    if (reason !== 'K.O.!' && winner.state !== 'ko') {
      winner.state = 'victory';
      winner.stateFrame = 0;
      winner.moveKey = null;
      winner.vx = 0;
    }
    if (winner.roundsWon >= PHYSICS.roundsToWin) {
      state.winnerSlot = winnerSlot;
    }
  }
  if (audio && reason === 'TIME OVER') {
    audio.playGong();
  }
}

function spawnProjectile(state, fighter, move) {
  const spawnX = fighter.x + fighter.facing * 64;
  const spawnY = fighter.y + move.hitYOffset;
  state.projectiles.push({
    ownerSlot: fighter.slot,
    fighterId: fighter.id,
    x: spawnX,
    y: spawnY,
    vx: fighter.facing * move.projectileSpeed,
    facing: fighter.facing,
    radius: move.projectileRadius,
    move,
    age: 0,
    active: true,
    trail: [],
  });
}

function updateFighterLogic(state, fighter, opponent, input, dt, allowControl, audio) {
  fighter.animTime += dt;
  fighter.scarfPhase += dt * (4.5 + Math.abs(fighter.vx) * 0.015);
  fighter.stateFrame += 1;
  if (fighter.flashFrames > 0) fighter.flashFrames -= 1;
  if (fighter.blockFlashFrames > 0) fighter.blockFlashFrames -= 1;
  if (fighter.invulnFrames > 0) fighter.invulnFrames -= 1;
  if (fighter.comboTimer > 0) {
    fighter.comboTimer -= 1;
    if (fighter.comboTimer === 0 && fighter.state !== 'hitstun') {
      fighter.comboCount = 0;
    }
  }

  // Smooth health drain trail
  if (fighter.displayHealth > fighter.health) {
    fighter.displayHealth = Math.max(fighter.health, fighter.displayHealth - 36 * dt);
  } else {
    fighter.displayHealth = fighter.health;
  }

  // Auto-face opponent when neutral and grounded
  if (fighter.grounded && (fighter.state === 'idle' || fighter.state === 'walk' || fighter.state === 'block')) {
    if (opponent.x > fighter.x + 8) fighter.facing = 1;
    else if (opponent.x < fighter.x - 8) fighter.facing = -1;
  }

  // State machine progression
  if (fighter.state === 'attack') {
    const move = getMove(fighter, fighter.moveKey);
    fighter.moveFrame += 1;

    if (move && move.projectile && !fighter.projectileSpawned && fighter.moveFrame === move.startup) {
      fighter.projectileSpawned = true;
      spawnProjectile(state, fighter, move);
    }

    if (!move || fighter.moveFrame >= totalMoveFrames(move)) {
      fighter.state = fighter.grounded ? 'idle' : 'jump';
      fighter.moveKey = null;
      fighter.moveFrame = 0;
      fighter.stateFrame = 0;
    }
  } else if (fighter.state === 'hitstun' || fighter.state === 'blockstun') {
    fighter.stunFrames -= 1;
    if (fighter.stunFrames <= 0) {
      fighter.state = fighter.grounded ? 'idle' : 'jump';
      fighter.stateFrame = 0;
    }
  } else if (fighter.state === 'knockdown') {
    if (fighter.grounded) {
      fighter.stunFrames -= 1;
      if (fighter.stunFrames <= 0) {
        fighter.state = 'wakeup';
        fighter.stateFrame = 0;
        fighter.invulnFrames = 20;
      }
    }
  } else if (fighter.state === 'wakeup') {
    if (fighter.stateFrame >= 16) {
      fighter.state = 'idle';
      fighter.stateFrame = 0;
    }
  } else if (allowControl && canFighterAct(fighter)) {
    if (input.attack) {
      const started = startMove(state, fighter, input.attack, audio);
      if (started) {
        // Attack started cleanly
      }
    }

    if (fighter.state !== 'attack') {
      if (fighter.grounded) {
        if (input.block) {
          fighter.state = 'block';
          fighter.vx *= 0.6;
        } else if (input.jump) {
          fighter.grounded = false;
          fighter.state = 'jump';
          fighter.stateFrame = 0;
          fighter.vy = fighter.def.jumpVelocity;
          fighter.vx = input.moveDir * fighter.def.walkForward * 0.92;
          spawnDust(state, fighter.x, STAGE.groundY, -input.moveDir, 6);
          if (audio) audio.playJump();
        } else if (input.moveDir !== 0) {
          const movingForward = input.moveDir === fighter.facing;
          const speed = movingForward ? fighter.def.walkForward : fighter.def.walkBackward;
          fighter.vx = input.moveDir * speed;
          fighter.state = 'walk';
        } else {
          fighter.state = 'idle';
        }
      } else {
        // Subtle air drift control
        fighter.vx += input.moveDir * 360 * dt;
        fighter.vx = Math.max(-360, Math.min(360, fighter.vx));
      }
    }
  }

  // Integrate physics
  fighter.x += fighter.vx * dt;
  if (!fighter.grounded) {
    fighter.vy += PHYSICS.gravity * dt;
    fighter.y += fighter.vy * dt;
    if (fighter.y >= STAGE.groundY) {
      fighter.y = STAGE.groundY;
      if (fighter.state === 'knockdown' && Math.abs(fighter.vy) > 190) {
        fighter.vy = -fighter.vy * 0.26;
        fighter.vx *= 0.58;
        spawnDust(state, fighter.x, STAGE.groundY, 0, 8);
        state.shakeIntensity = Math.max(state.shakeIntensity, 5);
      } else if (fighter.state === 'ko' && Math.abs(fighter.vy) > 180) {
        fighter.vy = -fighter.vy * 0.28;
        fighter.vx *= 0.52;
        spawnDust(state, fighter.x, STAGE.groundY, 0, 10);
        state.shakeIntensity = Math.max(state.shakeIntensity, 7);
      } else {
        fighter.vy = 0;
        fighter.grounded = true;
        if (fighter.state === 'jump') {
          fighter.state = 'idle';
          fighter.stateFrame = 0;
          spawnDust(state, fighter.x, STAGE.groundY, 0, 5);
        }
      }
    }
  } else {
    // Ground friction when not actively walking
    if (fighter.state !== 'walk') {
      fighter.vx *= PHYSICS.friction;
      if (Math.abs(fighter.vx) < 6) fighter.vx = 0;
    }
  }

  // Stage wall clamps
  if (fighter.x < STAGE.leftWall) {
    fighter.x = STAGE.leftWall;
    if (fighter.vx < 0) fighter.vx = 0;
  } else if (fighter.x > STAGE.rightWall) {
    fighter.x = STAGE.rightWall;
    if (fighter.vx > 0) fighter.vx = 0;
  }
}

function separateFighters(f1, f2) {
  if (f1.state === 'ko' || f2.state === 'ko') return;
  const verticalGap = Math.abs(f1.y - f2.y);
  if (verticalGap > 102) return; // Allow clean jump-overs (cross-ups)

  const minDist = f1.def.bodyRadius + f2.def.bodyRadius;
  const dx = f2.x - f1.x;
  const dist = Math.abs(dx);
  if (dist < minDist) {
    const overlap = (minDist - dist) * 0.5;
    const dir = dx >= 0 ? 1 : -1;
    f1.x = Math.max(STAGE.leftWall, Math.min(STAGE.rightWall, f1.x - dir * overlap));
    f2.x = Math.max(STAGE.leftWall, Math.min(STAGE.rightWall, f2.x + dir * overlap));
  }
}

function updateProjectiles(state, dt, audio) {
  for (const p of state.projectiles) {
    if (!p.active) continue;
    p.age += 1;
    p.trail.push({ x: p.x, y: p.y });
    if (p.trail.length > 9) p.trail.shift();
    p.x += p.vx * dt;

    if (p.age % 2 === 0) {
      const col = p.fighterId === 'ember' ? '#ff9d3b' : '#5ef2fa';
      state.particles.push({
        x: p.x - p.facing * 12 + (state.rng() - 0.5) * 14,
        y: p.y + (state.rng() - 0.5) * 18,
        vx: -p.facing * (45 + state.rng() * 65),
        vy: (state.rng() - 0.5) * 55,
        size: 3 + state.rng() * 3.5,
        color: col,
        age: 0,
        maxAge: 14,
        gravity: 0,
      });
    }

    if (p.x < -80 || p.x > STAGE.width + 80) {
      p.active = false;
    }
  }

  // Projectile vs projectile clash
  for (let i = 0; i < state.projectiles.length; i++) {
    const a = state.projectiles[i];
    if (!a.active) continue;
    for (let j = i + 1; j < state.projectiles.length; j++) {
      const b = state.projectiles[j];
      if (!b.active || a.ownerSlot === b.ownerSlot) continue;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < a.radius + b.radius + 6) {
        a.active = false;
        b.active = false;
        const cx = (a.x + b.x) * 0.5;
        const cy = (a.y + b.y) * 0.5;
        state.hitstopFrames = Math.max(state.hitstopFrames, 7);
        state.shakeIntensity = Math.max(state.shakeIntensity, 10);
        spawnHitSpark(state, cx, cy, 'clash', '#ff9233', '#66f7ff');
        spawnFloatingText(state, cx, cy - 48, 'CLASH!', '#ffffff');
        if (audio) audio.playClash();
      }
    }
  }

  // Projectile vs opponent hurtbox
  for (const p of state.projectiles) {
    if (!p.active) continue;
    const defender = state.fighters[1 - p.ownerSlot];
    const attacker = state.fighters[p.ownerSlot];
    if (defender.invulnFrames > 0 || defender.state === 'knockdown' || defender.state === 'ko') continue;

    const hurt = getHurtbox(defender);
    const pBox = {
      x: p.x - p.radius * 0.85,
      y: p.y - p.radius * 0.85,
      w: p.radius * 1.7,
      h: p.radius * 1.7,
    };
    if (boxesOverlap(pBox, hurt)) {
      p.active = false;
      resolveHit(state, attacker, defender, p.move, 'special', p.x, p.y, p.facing, audio);
    }
  }

  state.projectiles = state.projectiles.filter((p) => p.active);
}

function updateEffects(state, dt) {
  for (const s of state.sparks) s.age += 1;
  state.sparks = state.sparks.filter((s) => s.age < s.maxAge);

  for (const pt of state.particles) {
    pt.age += 1;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.maxAge);

  for (const ft of state.floatingTexts) {
    ft.age += 1;
    ft.y -= 34 * dt;
  }
  state.floatingTexts = state.floatingTexts.filter((ft) => ft.age < ft.maxAge);

  for (const em of state.ambientEmbers) {
    em.x += em.vx * dt;
    em.y += (em.vy + Math.sin(state.stageTime * 2 + em.phase) * 8) * dt;
    if (em.x < -10) em.x = STAGE.width + 10;
    if (em.y < 60) {
      em.y = STAGE.groundY - 12;
      em.x = state.rng() * STAGE.width;
    }
  }

  if (state.shakeIntensity > 0.2) {
    state.shakeX = (state.rng() * 2 - 1) * state.shakeIntensity;
    state.shakeY = (state.rng() * 2 - 1) * state.shakeIntensity * 0.7;
    state.shakeIntensity *= 0.82;
  } else {
    state.shakeIntensity = 0;
    state.shakeX = 0;
    state.shakeY = 0;
  }
}

export function stepCombatTick(state, inputs, audio) {
  const dt = PHYSICS.fixedDt;
  state.stageTime += dt;

  // Ambient visual effects & screen shake update even during hitstop
  updateEffects(state, dt);

  if (state.hitstopFrames > 0) {
    state.hitstopFrames -= 1;
    return;
  }

  // KO dramatic slow-motion (updates gameplay every 3rd tick)
  if (state.koSlowMoFrames > 0) {
    state.koSlowMoFrames -= 1;
    state.slowMoDivider = (state.slowMoDivider + 1) % 3;
    if (state.slowMoDivider !== 0) return;
  } else if (state.phase === 'roundEnd' && state.roundWinnerSlot !== null) {
    const winner = state.fighters[state.roundWinnerSlot];
    if (winner.state !== 'victory' && winner.state !== 'ko' && winner.grounded) {
      winner.state = 'victory';
      winner.stateFrame = 0;
      winner.moveKey = null;
      winner.vx = 0;
    }
  }

  const allowControl = state.phase === 'fight';
  const [f1, f2] = state.fighters;

  updateFighterLogic(state, f1, f2, inputs[0], dt, allowControl, audio);
  updateFighterLogic(state, f2, f1, inputs[1], dt, allowControl, audio);
  separateFighters(f1, f2);

  if (state.phase === 'fight') {
    // Melee hit checks
    for (let slot = 0; slot < 2; slot++) {
      const attacker = state.fighters[slot];
      const defender = state.fighters[1 - slot];
      if (attacker.moveHasHit) continue;
      if (defender.invulnFrames > 0 || defender.state === 'knockdown' || defender.state === 'ko') continue;

      const hitBox = getAttackHitbox(attacker);
      if (!hitBox) continue;
      const hurtBox = getHurtbox(defender);
      if (boxesOverlap(hitBox, hurtBox)) {
        attacker.moveHasHit = true;
        const contactX = (Math.max(hitBox.x, hurtBox.x) + Math.min(hitBox.x + hitBox.w, hurtBox.x + hurtBox.w)) * 0.5;
        const contactY = (Math.max(hitBox.y, hurtBox.y) + Math.min(hitBox.y + hitBox.h, hurtBox.y + hurtBox.h)) * 0.5;
        resolveHit(state, attacker, defender, hitBox.move, attacker.moveKey, contactX, contactY, attacker.facing, audio);
      }
    }

    // Projectile updates and collisions
    updateProjectiles(state, dt, audio);

    // Round countdown timer
    state.timerSubTicks += 1;
    if (state.timerSubTicks >= 60) {
      state.timerSubTicks = 0;
      if (state.timer > 0) {
        state.timer -= 1;
      }
      if (state.timer <= 0 && state.phase === 'fight') {
        const winnerSlot =
          f1.health > f2.health ? 0 : f2.health > f1.health ? 1 : null;
        finishRound(state, winnerSlot, 'TIME OVER', audio);
      }
    }
  } else {
    // Still animate any remaining projectiles cleanly after round ends
    updateProjectiles(state, dt, null);
  }
}
