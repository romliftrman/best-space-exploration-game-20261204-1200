// Input: keyboard state plus mouse clicks on the canvas (click a world to
// plot a route to it; click panels to use them). Actions are edge-triggered
// and consumed once per frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_SURVEY = 8;
export const ACTION_DOCK = 16;
export const ACTION_BOARD = 32;
export const ACTION_MAP = 64;
export const ACTION_NEXT_SECTOR = 128;

export function createInput(canvas) {
  const keys = new Set();
  const actions = { bits: 0 };
  let click = null;
  let mouse = { x: 0, y: 0 };

  const keyMap = {
    Space: ACTION_SCAN, KeyE: ACTION_SURVEY, KeyF: ACTION_DOCK,
    KeyC: ACTION_BOARD, KeyM: ACTION_MAP, KeyN: ACTION_NEXT_SECTOR,
    Enter: ACTION_CONFIRM, Escape: ACTION_PAUSE, KeyP: ACTION_PAUSE,
  };
  const confirmKeys = new Set(['Space', 'Enter']);

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (keyMap[e.code]) actions.bits |= keyMap[e.code];
    if (confirmKeys.has(e.code)) actions.bits |= ACTION_CONFIRM;
    keys.add(e.code);
  }
  function onKeyUp(e) { keys.delete(e.code); }
  function onClick(e) {
    const rect = canvas.getBoundingClientRect();
    click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    mouse = { ...click };
  }
  function onMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('mousemove', onMove);

  return {
    direction() {
      return {
        left: keys.has('ArrowLeft') || keys.has('KeyA'),
        right: keys.has('ArrowRight') || keys.has('KeyD'),
        up: keys.has('ArrowUp') || keys.has('KeyW'),
        down: keys.has('ArrowDown') || keys.has('KeyS'),
        boost: keys.has('ShiftLeft') || keys.has('ShiftRight'),
        scanHeld: keys.has('Space'),
      };
    },
    takeActions() { const b = actions.bits; actions.bits = 0; return b; },
    takeClick() { const c = click; click = null; return c; },
    mouse() { return mouse; },
    held(code) { return keys.has(code); },
  };
}
