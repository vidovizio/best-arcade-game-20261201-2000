// Keyboard, mouse and pointer input for STARSHARD ARCADE.
// Held keys move; pointer position aims; clicks and Space fire; P/Esc pause; R restarts.
// One-shot presses queue as bit flags so nothing is lost or double-counted between frames.

export const ACTION_START = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const FIRE = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);
const START = new Set(['Space', 'Enter']);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let actions = 0;
  let firing = false;
  let aimX = 640;
  let aimY = 0;
  let pointerInside = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (FIRE.has(event.code)) {
      firing = true;
      if (!event.repeat) actions |= ACTION_START;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else if (START.has(event.code)) {
      if (!event.repeat) actions |= ACTION_START;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (FIRE.has(event.code)) firing = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    firing = false;
  });

  function updatePointer(event) {
    const rect = target.getBoundingClientRect();
    // Convert client coordinates into the game's logical 1280x720 space.
    const sx = event.clientX - rect.left;
    const sy = event.clientY - rect.top;
    aimX = (sx / rect.width) * 1280;
    aimY = (sy / rect.height) * 720;
    pointerInside = true;
  }

  target.addEventListener('pointerdown', (event) => {
    updatePointer(event);
    actions |= ACTION_START;
    firing = true;
    target.setPointerCapture?.(event.pointerId);
  });
  target.addEventListener('pointermove', (event) => updatePointer(event));
  window.addEventListener('pointerup', () => { firing = false; });
  target.addEventListener('pointerleave', () => { pointerInside = false; });

  return {
    /** Horizontal steering: -1 left, 1 right, 0 none. */
    moveX() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** Vertical steering: -1 up, 1 down, 0 none. */
    moveY() {
      return (down ? 1 : 0) - (up ? 1 : 0);
    },
    /** Is the fire button (Space, or a held mouse button) down? */
    isFiring() {
      return firing;
    },
    /** Aim point in logical space (from the mouse; a rough fallback when never moved). */
    aim() {
      return { x: aimX, y: aimY, inside: pointerInside };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}