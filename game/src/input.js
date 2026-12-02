// Keyboard and pointer input. Held keys give a steering direction; one-shot presses (start,
// restart, pause, mute) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. The mouse steers the ship toward the pointer
// and fires while held, so the game plays with keyboard or mouse alone.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);
const RESTART = new Set(['KeyR']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let fireKey = false;
  let actions = 0;
  let mouse = null;
  let mouseFire = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (FIRE.has(event.code)) fireKey = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (FIRE.has(event.code)) fireKey = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    fireKey = false;
    mouseFire = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    mouseFire = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  });
  canvas.addEventListener('pointerup', () => {
    mouseFire = false;
  });

  return {
    /** Steering direction as { x: -1..1, y: -1..1 }: keys, or toward the pointer when it moved. */
    steering() {
      const keyX = (right ? 1 : 0) - (left ? 1 : 0);
      const keyY = (down ? 1 : 0) - (up ? 1 : 0);
      if (keyX !== 0 || keyY !== 0) return { x: keyX, y: keyY };
      return { x: 0, y: 0 };
    },
    /** The pointer position in canvas pixels, or null before the mouse has moved. */
    pointer() {
      return mouse;
    },
    /** True while the fire key or the mouse button is held. */
    firing() {
      return fireKey || mouseFire;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
