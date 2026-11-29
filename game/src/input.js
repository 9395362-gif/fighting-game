// Keyboard input tracking with action buffering for responsive fighting-game execution.

const BUFFER_FRAMES = 9;

const P1_BINDINGS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  block: ['KeyS'],
  jab: ['KeyF'],
  heavy: ['KeyG'],
  sweep: ['KeyH'],
  special: ['KeyT'],
};

const P2_BINDINGS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  block: ['ArrowDown'],
  jab: ['Comma'],
  heavy: ['Period'],
  sweep: ['Slash'],
  special: ['Quote', 'ShiftRight'],
};

const PREVENT_DEFAULT_CODES = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Space',
  'Slash',
  'Quote',
]);

export function createInputManager(callbacks = {}) {
  const held = new Set();
  const buffers = [new Map(), new Map()];
  const allBindings = [P1_BINDINGS, P2_BINDINGS];
  let tick = 0;

  function pushBufferedActions(code) {
    for (let slot = 0; slot < 2; slot++) {
      const map = allBindings[slot];
      for (const action of ['jump', 'jab', 'heavy', 'sweep', 'special']) {
        if (map[action].includes(code)) {
          buffers[slot].set(action, tick + BUFFER_FRAMES);
        }
      }
    }
  }

  function onKeyDown(event) {
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }
    if (callbacks.onUserGesture) callbacks.onUserGesture();
    if (event.repeat) return;

    held.add(event.code);
    pushBufferedActions(event.code);

    if (event.code === 'KeyM' && callbacks.onToggleMute) {
      callbacks.onToggleMute();
    } else if ((event.code === 'Enter' || event.code === 'Space') && callbacks.onConfirm) {
      callbacks.onConfirm();
    } else if (event.code === 'KeyR' && callbacks.onRematch) {
      callbacks.onRematch();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onBlur() {
    held.clear();
    buffers[0].clear();
    buffers[1].clear();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function isActionHeld(slot, action) {
    const codes = allBindings[slot][action];
    for (const code of codes) {
      if (held.has(code)) return true;
    }
    return false;
  }

  function consumeBuffered(slot, action) {
    const expiry = buffers[slot].get(action);
    if (expiry !== undefined && expiry >= tick) {
      buffers[slot].delete(action);
      return true;
    }
    return false;
  }

  function clearBuffers(slot) {
    if (slot === undefined) {
      buffers[0].clear();
      buffers[1].clear();
    } else {
      buffers[slot].clear();
    }
  }

  function advanceTick() {
    tick += 1;
    for (let slot = 0; slot < 2; slot++) {
      for (const [action, expiry] of buffers[slot].entries()) {
        if (expiry < tick) buffers[slot].delete(action);
      }
    }
  }

  function readHumanInput(slot) {
    const moveDir = (isActionHeld(slot, 'right') ? 1 : 0) - (isActionHeld(slot, 'left') ? 1 : 0);
    const block = isActionHeld(slot, 'block');
    const jump = consumeBuffered(slot, 'jump') || isActionHeld(slot, 'jump');

    let attack = null;
    if (consumeBuffered(slot, 'special')) attack = 'special';
    else if (consumeBuffered(slot, 'heavy')) attack = 'heavy';
    else if (consumeBuffered(slot, 'sweep')) attack = 'sweep';
    else if (consumeBuffered(slot, 'jab')) attack = 'jab';

    return {
      moveDir,
      block,
      jump,
      attack,
    };
  }

  return {
    advanceTick,
    clearBuffers,
    readHumanInput,
  };
}
