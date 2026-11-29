// Main boot, fixed-timestep loop, match state machine, and DOM HUD synchronization for Lantern Clash.

import { createCpuController } from './ai.js';
import { createAudioEngine } from './audio.js';
import { createMatchState, resetFullMatch, resetRoundPositions, stepCombatTick } from './combat.js';
import { PHYSICS, STAGE } from './fighters.js';
import { createInputManager } from './input.js';
import { renderFrame } from './render.js';
import { buildShotScene, parseShotQuery } from './scenes.js';

const INTRO_FRAMES = 96; // ~1.6s: "ROUND X" -> "FIGHT!"
const ROUND_END_FRAMES = 132; // ~2.2s before next round or matchEnd

function queryDom() {
  return {
    canvas: document.getElementById('game-canvas'),
    p1HealthFill: document.getElementById('p1-health-fill'),
    p1HealthTrail: document.getElementById('p1-health-trail'),
    p2HealthFill: document.getElementById('p2-health-fill'),
    p2HealthTrail: document.getElementById('p2-health-trail'),
    p1MeterFill: document.getElementById('p1-meter-fill'),
    p2MeterFill: document.getElementById('p2-meter-fill'),
    p1MeterWrap: document.getElementById('p1-meter-wrap'),
    p2MeterWrap: document.getElementById('p2-meter-wrap'),
    p1Pips: [document.getElementById('p1-pip-0'), document.getElementById('p1-pip-1')],
    p2Pips: [document.getElementById('p2-pip-0'), document.getElementById('p2-pip-1')],
    p2Tag: document.getElementById('p2-mode-tag'),
    timerText: document.getElementById('round-timer'),
    roundLabel: document.getElementById('round-label'),
    bannerWrap: document.getElementById('center-banner'),
    bannerTitle: document.getElementById('banner-title'),
    bannerSub: document.getElementById('banner-sub'),
    titleOverlay: document.getElementById('title-overlay'),
    matchEndOverlay: document.getElementById('match-end-overlay'),
    koKicker: document.querySelector('#match-end-overlay .ko-kicker'),
    winnerHeading: document.getElementById('winner-heading'),
    winnerScore: document.getElementById('winner-score'),
    btnStart: document.getElementById('btn-start'),
    btnModeHuman: document.getElementById('btn-mode-human'),
    btnModeCpu: document.getElementById('btn-mode-cpu'),
    btnRematch: document.getElementById('btn-rematch'),
    btnTitle: document.getElementById('btn-title'),
    btnMute: document.getElementById('btn-mute'),
  };
}

function syncHud(dom, state, audio) {
  const [p1, p2] = state.fighters;

  dom.p1HealthFill.style.width = `${Math.max(0, p1.health)}%`;
  dom.p1HealthTrail.style.width = `${Math.max(0, p1.displayHealth)}%`;
  dom.p2HealthFill.style.width = `${Math.max(0, p2.health)}%`;
  dom.p2HealthTrail.style.width = `${Math.max(0, p2.displayHealth)}%`;

  dom.p1MeterFill.style.width = `${Math.max(0, p1.meter)}%`;
  dom.p2MeterFill.style.width = `${Math.max(0, p2.meter)}%`;
  dom.p1MeterWrap.classList.toggle('ready', p1.meter >= PHYSICS.specialCost);
  dom.p2MeterWrap.classList.toggle('ready', p2.meter >= PHYSICS.specialCost);

  dom.p1Pips[0].classList.toggle('won', p1.roundsWon >= 1);
  dom.p1Pips[1].classList.toggle('won', p1.roundsWon >= 2);
  dom.p2Pips[0].classList.toggle('won', p2.roundsWon >= 1);
  dom.p2Pips[1].classList.toggle('won', p2.roundsWon >= 2);

  dom.p2Tag.textContent = state.p2IsCpu ? 'CPU' : '2P';
  dom.timerText.textContent = String(Math.max(0, state.timer)).padStart(2, '0');
  dom.timerText.classList.toggle('urgent', state.phase === 'fight' && state.timer <= 10);
  dom.roundLabel.textContent = `ROUND ${state.roundNumber}`;

  dom.btnModeHuman.classList.toggle('active', !state.p2IsCpu);
  dom.btnModeCpu.classList.toggle('active', state.p2IsCpu);
  dom.btnMute.textContent = audio.isMuted() ? 'SFX: OFF' : 'SFX: ON';
  dom.btnMute.setAttribute('aria-pressed', String(audio.isMuted()));

  dom.titleOverlay.classList.toggle('hidden', state.phase !== 'title');
  dom.matchEndOverlay.classList.toggle('hidden', state.phase !== 'matchEnd');

  if (state.phase === 'intro') {
    dom.bannerWrap.classList.remove('hidden');
    if (state.phaseFrames < 54) {
      dom.bannerTitle.textContent = `ROUND ${state.roundNumber}`;
      dom.bannerSub.textContent = 'EMBER  VS  GALE';
    } else {
      dom.bannerTitle.textContent = 'FIGHT!';
      dom.bannerSub.textContent = '';
    }
  } else if (state.phase === 'roundEnd') {
    dom.bannerWrap.classList.remove('hidden');
    dom.bannerTitle.textContent = state.koReason || 'K.O.!';
    if (state.roundWinnerSlot !== null) {
      dom.bannerSub.textContent = `${state.fighters[state.roundWinnerSlot].name} TAKES THE ROUND`;
    } else {
      dom.bannerSub.textContent = 'DRAW ROUND';
    }
  } else {
    dom.bannerWrap.classList.add('hidden');
  }

  if (state.phase === 'matchEnd') {
    const winFighter = state.winnerSlot !== null ? state.fighters[state.winnerSlot] : p1;
    if (dom.koKicker) dom.koKicker.textContent = state.koReason || 'K.O.!';
    dom.winnerHeading.textContent = `${winFighter.name} WINS!`;
    dom.winnerScore.textContent = `FINAL SCORE ${p1.roundsWon} – ${p2.roundsWon}`;
  }
}

function boot() {
  const dom = queryDom();
  const ctx = dom.canvas.getContext('2d');
  dom.canvas.width = STAGE.width;
  dom.canvas.height = STAGE.height;

  const audio = createAudioEngine();
  const cpu = createCpuController();
  const { shot, seed } = parseShotQuery();

  let state = shot ? buildShotScene(shot, seed) : null;
  if (!state) {
    state = createMatchState(seed, false);
  }

  function startMatch() {
    audio.unlock();
    resetFullMatch(state, state.p2IsCpu);
    cpu.reset();
    state.phase = 'intro';
    state.phaseFrames = 0;
    audio.playGong();
  }

  function returnToTitle() {
    audio.unlock();
    resetFullMatch(state, state.p2IsCpu);
    state.phase = 'title';
    state.phaseFrames = 0;
  }

  const input = createInputManager({
    onUserGesture: () => audio.unlock(),
    onToggleMute: () => {
      audio.toggleMute();
      syncHud(dom, state, audio);
    },
    onConfirm: () => {
      if (state.phase === 'title') startMatch();
    },
    onRematch: () => {
      if (state.phase === 'matchEnd') startMatch();
    },
  });

  dom.btnStart.addEventListener('click', () => startMatch());
  dom.btnRematch.addEventListener('click', () => startMatch());
  dom.btnTitle.addEventListener('click', () => returnToTitle());
  dom.btnModeHuman.addEventListener('click', () => {
    audio.unlock();
    state.p2IsCpu = false;
    syncHud(dom, state, audio);
  });
  dom.btnModeCpu.addEventListener('click', () => {
    audio.unlock();
    state.p2IsCpu = true;
    syncHud(dom, state, audio);
  });
  dom.btnMute.addEventListener('click', () => {
    audio.toggleMute();
    syncHud(dom, state, audio);
  });

  // Deterministic frozen screenshot mode: render exact frame once and stay crisp
  if (state.frozenShot) {
    syncHud(dom, state, audio);
    renderFrame(ctx, state);
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function stepStateMachine() {
    const frozen = state.hitstopFrames > 0;
    const idleInput = { moveDir: 0, block: false, jump: false, attack: null };

    if (!frozen) {
      input.advanceTick();
    }

    const p1Input = !frozen && state.phase === 'fight' ? input.readHumanInput(0) : idleInput;
    let p2Input = idleInput;
    if (!frozen && state.phase === 'fight') {
      p2Input = state.p2IsCpu
        ? cpu.update(state.fighters[1], state.fighters[0], state.projectiles, state.rng)
        : input.readHumanInput(1);
    }

    if (state.phase === 'intro') {
      state.phaseFrames += 1;
      if (state.phaseFrames === 54) {
        audio.playGong();
      }
      if (state.phaseFrames >= INTRO_FRAMES) {
        state.phase = 'fight';
        state.phaseFrames = 0;
        input.clearBuffers();
      }
    } else if (state.phase === 'roundEnd') {
      state.phaseFrames += 1;
      if (state.phaseFrames >= ROUND_END_FRAMES) {
        if (state.winnerSlot !== null) {
          state.phase = 'matchEnd';
          state.phaseFrames = 0;
          audio.playVictory();
        } else {
          state.roundNumber += 1;
          resetRoundPositions(state);
          cpu.reset();
          state.phase = 'intro';
          state.phaseFrames = 0;
          audio.playGong();
        }
      }
    }

    stepCombatTick(state, [p1Input, p2Input], audio);
  }

  function frame(now) {
    const elapsed = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;

    while (accumulator >= PHYSICS.fixedDt) {
      stepStateMachine();
      accumulator -= PHYSICS.fixedDt;
    }

    syncHud(dom, state, audio);
    renderFrame(ctx, state);
    window.requestAnimationFrame(frame);
  }

  syncHud(dom, state, audio);
  renderFrame(ctx, state);
  window.requestAnimationFrame(frame);
}

boot();
