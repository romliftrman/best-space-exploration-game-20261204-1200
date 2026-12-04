// Save and load: the whole charter persists in localStorage, so a run can be
// continued after the tab closes. Save is a plain JSON snapshot — no network,
// no cookies, nothing leaves the machine.
import { SAVE_KEY } from './config.js';

export function saveGame(snapshot) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearSave() {
  try { window.localStorage.removeItem(SAVE_KEY); } catch { /* storage off */ }
}

export function hasSave() {
  try { return window.localStorage.getItem(SAVE_KEY) !== null; } catch { return false; }
}
