// Deterministic ?shot= screenshot scene setups for reproducible promotional & judge captures.

import { createMatchState, spawnDust, spawnFloatingText, spawnHitSpark } from './combat.js';
import { getMove, STAGE } from './fighters.js';

export function parseShotQuery(search = window.location.search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const rawSeed = Number(params.get('seed'));
  const seed = Number.isFinite(rawSeed) && rawSeed > 0 ? Math.floor(rawSeed) : 1;
  return { shot, seed };
}

export function buildShotScene(shot, seed = 1) {
  const state = createMatchState(seed, false);
  const [p1, p2] = state.fighters;
  state.frozenShot = shot;
  state.stageTime = 2.4;

  if (shot === 'start') {
    // Cover shot: Title / VS showcase with both fighters dramatically posed on the dusk rooftop
    state.phase = 'title';
    state.roundNumber = 1;
    state.timer = 60;
    p1.x = 328;
    p1.y = STAGE.groundY;
    p1.facing = 1;
    p1.state = 'idle';
    p1.health = 100;
    p1.displayHealth = 100;
    p1.meter = 40;
    p1.animTime = 0.6;
    p1.scarfPhase = 1.2;

    p2.x = 952;
    p2.y = STAGE.groundY;
    p2.facing = -1;
    p2.state = 'idle';
    p2.health = 100;
    p2.displayHealth = 100;
    p2.meter = 40;
    p2.animTime = 1.8;
    p2.scarfPhase = 2.4;
    return state;
  }

  if (shot === 'clash') {
    // Mid-fight heavy strike connecting with bright fiery hit spark, health bars depleted, hitstop feel
    state.phase = 'fight';
    state.roundNumber = 2;
    state.timer = 43;
    p1.roundsWon = 1;
    p2.roundsWon = 0;

    p1.x = 538;
    p1.y = STAGE.groundY;
    p1.facing = 1;
    p1.state = 'attack';
    p1.moveKey = 'heavy';
    p1.moveFrame = 13; // Peak active frame of Blaze Kick
    p1.health = 78;
    p1.displayHealth = 78;
    p1.meter = 64;
    p1.animTime = 2.1;
    p1.scarfPhase = 3.2;

    p2.x = 732;
    p2.y = STAGE.groundY;
    p2.facing = -1;
    p2.state = 'hitstun';
    p2.stunFrames = 18;
    p2.flashFrames = 0;
    p2.health = 54;
    p2.displayHealth = 71; // Visible damage trail chunk
    p2.meter = 48;
    p2.comboCount = 2;
    p2.animTime = 2.5;
    p2.scarfPhase = 4.1;

    state.shakeX = 6;
    state.shakeY = -3;
    spawnHitSpark(state, 686, STAGE.groundY - 118, 'heavy', p1.def.colors.primary, p1.def.colors.accent);
    // Advance spark slightly so rays and ring look explosive
    for (const s of state.sparks) s.age = 4;
    for (const pt of state.particles) {
      pt.x += pt.vx * 0.04;
      pt.y += pt.vy * 0.04;
      pt.age = 3;
    }
    spawnDust(state, p1.x - 16, STAGE.groundY, -1, 7);
    spawnFloatingText(state, 686, STAGE.groundY - 196, '2 HITS!', '#ffe169');
    return state;
  }

  if (shot === 'special') {
    // Special moves showcase: Ember's Lantern Fireball & Gale's Squall Crescent both in flight!
    state.phase = 'fight';
    state.roundNumber = 2;
    state.timer = 31;
    p1.roundsWon = 1;
    p2.roundsWon = 1;

    p1.x = 290;
    p1.y = STAGE.groundY;
    p1.facing = 1;
    p1.state = 'attack';
    p1.moveKey = 'special';
    p1.moveFrame = 15;
    p1.health = 66;
    p1.displayHealth = 66;
    p1.meter = 30;
    p1.scarfPhase = 2.8;

    p2.x = 990;
    p2.y = STAGE.groundY;
    p2.facing = -1;
    p2.state = 'attack';
    p2.moveKey = 'special';
    p2.moveFrame = 16;
    p2.health = 62;
    p2.displayHealth = 62;
    p2.meter = 26;
    p2.scarfPhase = 3.7;

    const m1 = getMove(p1, 'special');
    const m2 = getMove(p2, 'special');
    state.projectiles.push({
      ownerSlot: 0,
      fighterId: 'ember',
      x: 518,
      y: STAGE.groundY - 114,
      vx: m1.projectileSpeed,
      facing: 1,
      radius: m1.projectileRadius,
      move: m1,
      age: 14,
      active: true,
      trail: [
        { x: 392, y: STAGE.groundY - 114 },
        { x: 420, y: STAGE.groundY - 115 },
        { x: 448, y: STAGE.groundY - 113 },
        { x: 476, y: STAGE.groundY - 114 },
        { x: 498, y: STAGE.groundY - 114 },
      ],
    });
    state.projectiles.push({
      ownerSlot: 1,
      fighterId: 'gale',
      x: 762,
      y: STAGE.groundY - 116,
      vx: -m2.projectileSpeed,
      facing: -1,
      radius: m2.projectileRadius,
      move: m2,
      age: 14,
      active: true,
      trail: [
        { x: 888, y: STAGE.groundY - 116 },
        { x: 860, y: STAGE.groundY - 115 },
        { x: 832, y: STAGE.groundY - 117 },
        { x: 804, y: STAGE.groundY - 116 },
        { x: 782, y: STAGE.groundY - 116 },
      ],
    });

    // Scatter fiery and storm particles behind both projectiles
    for (let i = 0; i < 14; i++) {
      state.particles.push({
        x: 410 + state.rng() * 95,
        y: STAGE.groundY - 138 + state.rng() * 48,
        vx: -40,
        vy: 0,
        size: 3.5 + state.rng() * 3.5,
        color: i % 2 === 0 ? '#ffe074' : '#ff6a2b',
        age: 3,
        maxAge: 18,
        gravity: 0,
      });
      state.particles.push({
        x: 775 + state.rng() * 95,
        y: STAGE.groundY - 140 + state.rng() * 48,
        vx: 40,
        vy: 0,
        size: 3.5 + state.rng() * 3.5,
        color: i % 2 === 0 ? '#d8fbff' : '#46e2eb',
        age: 3,
        maxAge: 18,
        gravity: 0,
      });
    }
    return state;
  }

  if (shot === 'ko') {
    // Match finish: K.O. & Winner banner, Ember triumphantly posing, Gale downed on rooftop
    state.phase = 'matchEnd';
    state.roundNumber = 3;
    state.timer = 19;
    state.winnerSlot = 0;
    state.roundWinnerSlot = 0;
    state.koReason = 'K.O.!';

    p1.roundsWon = 2;
    p1.x = 450;
    p1.y = STAGE.groundY;
    p1.facing = 1;
    p1.state = 'victory';
    p1.health = 34;
    p1.displayHealth = 34;
    p1.meter = 88;
    p1.animTime = 1.4;
    p1.scarfPhase = 2.0;

    p2.roundsWon = 1;
    p2.x = 815;
    p2.y = STAGE.groundY;
    p2.facing = -1;
    p2.state = 'ko';
    p2.health = 0;
    p2.displayHealth = 14;
    p2.meter = 52;

    spawnDust(state, p2.x, STAGE.groundY, 1, 12);
    for (let i = 0; i < 16; i++) {
      state.particles.push({
        x: p1.x - 45 + state.rng() * 95,
        y: STAGE.groundY - 40 - state.rng() * 145,
        vx: (state.rng() - 0.5) * 30,
        vy: -50,
        size: 3 + state.rng() * 4,
        color: i % 2 === 0 ? '#ffe074' : '#ff6a2b',
        age: 2,
        maxAge: 24,
        gravity: 0,
      });
    }
    return state;
  }

  return null;
}
