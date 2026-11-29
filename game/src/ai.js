// Tactical CPU opponent for P2: spacing, range-appropriate pokes, punishes, and reactive defense.

import { PHYSICS } from './fighters.js';

export function createCpuController() {
  let decisionCooldown = 0;
  let intent = {
    moveDir: 0,
    block: false,
    jump: false,
    attack: null,
  };
  let blockHoldFrames = 0;
  let strafeDir = 0;
  let strafeFrames = 0;

  function reset() {
    decisionCooldown = 14;
    blockHoldFrames = 0;
    strafeDir = 0;
    strafeFrames = 0;
    intent = { moveDir: 0, block: false, jump: false, attack: null };
  }

  function update(self, opponent, projectiles, rng) {
    const dx = opponent.x - self.x;
    const dist = Math.abs(dx);
    const toward = dx >= 0 ? 1 : -1;

    // Check incoming enemy projectile
    let incomingProj = null;
    for (const p of projectiles) {
      if (p.ownerSlot === self.slot) continue;
      const pdx = p.x - self.x;
      const approaching = (pdx < 0 && p.vx > 0) || (pdx > 0 && p.vx < 0);
      if (approaching && Math.abs(pdx) < 250) {
        incomingProj = p;
        break;
      }
    }

    if (blockHoldFrames > 0) {
      blockHoldFrames -= 1;
      return { moveDir: 0, block: true, jump: false, attack: null };
    }

    // React to incoming projectile: jump over or block
    if (incomingProj && self.grounded && self.state !== 'attack') {
      const pDist = Math.abs(incomingProj.x - self.x);
      if (pDist < 190 && pDist > 95 && rng() < 0.08) {
        return { moveDir: toward, block: false, jump: true, attack: null };
      }
      if (pDist < 145) {
        blockHoldFrames = 14;
        return { moveDir: 0, block: true, jump: false, attack: null };
      }
    }

    // React to opponent attacking within threat range
    if (opponent.state === 'attack' && dist < 178 && self.grounded && self.state !== 'attack') {
      if (rng() < 0.14) {
        blockHoldFrames = 16;
        return { moveDir: 0, block: true, jump: false, attack: null };
      }
    }

    if (decisionCooldown > 0) {
      decisionCooldown -= 1;
      if (strafeFrames > 0) {
        strafeFrames -= 1;
        return { moveDir: strafeDir, block: false, jump: false, attack: null };
      }
      return { moveDir: intent.moveDir, block: false, jump: false, attack: null };
    }

    // Choose next tactical action based on distance and meter
    let moveDir = 0;
    let jump = false;
    let attack = null;
    const roll = rng();

    if (opponent.state === 'knockdown') {
      // Hold spacing while opponent wakes up
      moveDir = dist < 160 ? -toward : toward;
      strafeDir = moveDir;
      strafeFrames = 12;
      decisionCooldown = 14;
    } else if (dist > 340) {
      if (self.meter >= PHYSICS.specialCost && roll < 0.34) {
        attack = 'special';
        decisionCooldown = 26;
      } else {
        moveDir = toward;
        strafeDir = toward;
        strafeFrames = 16;
        decisionCooldown = 12;
      }
    } else if (dist > 158) {
      if (self.meter >= PHYSICS.specialCost && roll < 0.18) {
        attack = 'special';
        decisionCooldown = 24;
      } else if (roll < 0.56) {
        moveDir = toward;
        strafeDir = toward;
        strafeFrames = 12;
        decisionCooldown = 10;
      } else if (roll < 0.72) {
        moveDir = toward;
        jump = true;
        decisionCooldown = 20;
      } else {
        moveDir = -toward;
        strafeDir = -toward;
        strafeFrames = 10;
        decisionCooldown = 14;
      }
    } else if (dist > 102) {
      // Mid-range footsies: heavy, sweep, or step in
      if (roll < 0.32) {
        attack = 'sweep';
        decisionCooldown = 20;
      } else if (roll < 0.62) {
        attack = 'heavy';
        decisionCooldown = 22;
      } else if (roll < 0.78) {
        moveDir = toward;
        strafeDir = toward;
        strafeFrames = 8;
        decisionCooldown = 9;
      } else {
        blockHoldFrames = 14;
        decisionCooldown = 14;
        return { moveDir: 0, block: true, jump: false, attack: null };
      }
    } else {
      // Close range: fast jab, sweep mixup, or defensive guard
      if (roll < 0.45) {
        attack = 'jab';
        decisionCooldown = 11;
      } else if (roll < 0.68) {
        attack = 'sweep';
        decisionCooldown = 20;
      } else if (roll < 0.82) {
        attack = 'heavy';
        decisionCooldown = 22;
      } else {
        moveDir = -toward;
        strafeDir = -toward;
        strafeFrames = 10;
        decisionCooldown = 12;
      }
    }

    intent = { moveDir, block: false, jump, attack };
    return intent;
  }

  return {
    reset,
    update,
  };
}
