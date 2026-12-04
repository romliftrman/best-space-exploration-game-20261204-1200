// STARLIGHT CHARTER — boot, loop, and the game state machine.
// One original mechanic: slingshot route-plotting. Thrust burns fuel; gravity
// is free. Scan worlds, survey their yield, sell at outposts, finish the charter.
//
// ?seed=N fixes the sector. ?shot=<name> stages that scene through the real
// simulation and sets window.__shotReady. ?selftest=1 runs the checks.
import { GAME_MODES, SOL_SECONDS, START_CREDITS, START_FUEL, STEP, WORLD_SIZE } from './config.js';
import { generateSector, advanceSector } from './sector.js';
import { createShip, stepShip, EVENT_SLINGSHOT, EVENT_CRASH } from './ship.js';
import { forecastRoute } from './route.js';
import { createScanState, stepScan, startSurvey, cargoUsed } from './scan.js';
import { createContractState, acceptContract, updateContracts, expireContracts } from './contracts.js';
import { buyUpgrade, refuelCost, repairCost, sellCargo, upgradeCatalog } from './economy.js';
import { createLogbook, checkMedals } from './logbook.js';
import { saveGame, loadGame, hasSave } from './save.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_SCAN, ACTION_SURVEY, ACTION_DOCK, ACTION_BOARD, ACTION_MAP, ACTION_NEXT_SECTOR } from './input.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_OVER } from './render.js';
import { stageShot } from './shots.js';
import { runSelftest as runPureSelftest } from './selftest.js';
import { ensureAudio, setThrustHum, sfx } from './audio.js';

const MAX_FRAME = 0.25;

export function createGame(seed, mode) {
  const sector = generateSector(seed, 0);
  const ship = createShip();
  ship.fuel = START_FUEL;
  const game = {
    seed, mode: mode || 'charter',
    screen: SCREEN_TITLE, panel: null,
    sector, sectorIndex: 0,
    sectorStates: {},
    ship,
    res: { credits: START_CREDITS, he3: 0, ore: 0, water: 0, crystal: 0, relic: 0 },
    rep: 0,
    contracts: createContractState(),
    logbook: createLogbook(),
    scan: createScanState(),
    stats: {
      sol: 1, dayFrac: 0, timeSec: 0, surveyed: 0, scanned: 0,
      slingshots: 0, distance: 0, contractsDone: 0, creditsEarned: 0,
      relicsTotal: 0, he3Total: 0, oreTotal: 0, waterTotal: 0, crystalTotal: 0,
      refuels: 0, wormholes: 0, derelicts: 0,
    },
    route: null, routeTarget: null,
    message: '', messageT: 0,
    hasSave: false, won: false, lost: false,
    timeSec: 0,
    ownedUpgrades: new Set(),
    surveyedKinds: {}, surveyedBySector: {},
    econ: { refuel: 0, repair: 0, sellTotal: 0, sellLines: [], upgrades: [] },
  };
  game.hasSave = hasSave();
  return game;
}

/** Count surveyed worlds of a kind across all sectors (for contracts). */
export function surveyedByKind(game, type) {
  if (!type) return game.stats.surveyed;
  return game.surveyedKinds[type] || 0;
}

export function surveyedInSector(game, sectorIndex) {
  return game.surveyedBySector[sectorIndex] || 0;
}

export function setMessage(game, text, secs) {
  game.message = text;
  game.messageT = secs || 4;
}

/** Plot a route to a body and forecast it. */
export function plotRoute(game, target) {
  game.routeTarget = target;
  game.route = forecastRoute(game.ship, game.sector, target);
  setMessage(game, `Route → ${target.name}: fuel ${game.route.fuel} · ETA ${game.route.etaSol} sol · ${game.route.slingshots} slingshot${game.route.slingshots === 1 ? '' : 's'}`, 5);
}

/** Switch to another sector, restoring its surveyed state. */
export function gotoSector(game, index) {
  // Remember this sector's surveyed state.
  game.sectorStates[game.sectorIndex] = {
    scanned: game.sector.planets.filter((p) => p.scanned).map((p) => p.id),
    surveyed: game.sector.planets.filter((p) => p.surveyed).map((p) => p.id),
  };
  game.sectorIndex = index;
  game.sector = generateSector(game.seed, index);
  const saved = game.sectorStates[index];
  if (saved) {
    for (const p of game.sector.planets) {
      if (saved.scanned.includes(p.id)) p.scanned = true;
      if (saved.surveyed.includes(p.id)) p.surveyed = true;
    }
  }
  game.ship.x = game.sector.outpost.x + 120;
  game.ship.y = game.sector.outpost.y;
  game.ship.vx = 0; game.ship.vy = 0;
  game.route = null; game.routeTarget = null;
  game.scan = createScanState();
  setMessage(game, `Entered ${game.sector.name} — sector ${index + 1}/6`, 5);
}

/** One fixed step of the whole game. `input` is {left,right,up,down,boost,scanHeld,auto}. */
export function stepGame(game, input, dt) {
  if (game.screen !== SCREEN_PLAY) return;
  game.timeSec += dt;
  game.stats.timeSec = game.timeSec;
  game.stats.sol = 1 + Math.floor(game.timeSec / SOL_SECONDS);
  game.stats.dayFrac = (game.timeSec % SOL_SECONDS) / SOL_SECONDS;
  if (game.messageT > 0) game.messageT -= dt;
  if (game.messageT <= 0) game.message = '';

  advanceSector(game.sector, dt);
  const shipInput = { ...input };
  if (shipInput.auto && game.ship.autopilot && game.routeTarget) {
    shipInput.autoX = game.routeTarget.x;
    shipInput.autoY = game.routeTarget.y;
  }
  const events = stepShip(game.ship, game.sector, shipInput, dt, game.stats);
  if (events & EVENT_SLINGSHOT) {
    const s = game.ship.lastSling;
    game.logbook.entries.push({ sol: game.stats.sol, text: `Slingshot around ${s.name} — free speed, fuel saved` });
    setMessage(game, `SLINGSHOT around ${s.name}! +18% speed, 0 fuel`, 3);
    sfx.sling();
  }
  if (events & EVENT_CRASH) {
    const c = game.ship.lastCrash;
    setMessage(game, `Impact with ${c.name} — hull −${Math.round(c.dmg)}`, 3);
    sfx.crash();
  }
  // Scanning / surveying.
  game.scan.scanning = !!input.scanHeld;
  const scanEvents = stepScan(game.scan, game.ship, game.sector, dt, game.res, game.stats, game.logbook.entries);
  for (const e of scanEvents) {
    setMessage(game, e, 4);
    if (e.startsWith('SCAN')) sfx.scanDone();
    if (e.startsWith('SURVEY')) {
      sfx.survey();
      const p = game.sector.planets.find((x) => x.surveyed && game.logbook.entries[game.logbook.entries.length - 1].text.includes(x.name));
      void p;
    }
    if (e.startsWith('HAZARD')) sfx.alarm();
  }
  // Track survey totals for contracts and medals.
  if (scanEvents.some((e) => e.startsWith('SURVEY'))) {
    const last = game.logbook.entries[game.logbook.entries.length - 1];
    const p = game.sector.planets.find((x) => last.text.includes(x.name));
    if (p) {
      game.surveyedKinds[p.kind] = (game.surveyedKinds[p.kind] || 0) + 1;
      game.surveyedBySector[game.sectorIndex] = (game.surveyedBySector[game.sectorIndex] || 0) + 1;
      for (const [k, v] of Object.entries(p.yield)) {
        if (k === 'he3') game.stats.he3Total += v;
        if (k === 'ore') game.stats.oreTotal += v;
        if (k === 'water') game.stats.waterTotal += v;
        if (k === 'crystal') game.stats.crystalTotal += v;
        if (k === 'relic') game.stats.relicsTotal += v;
      }
    }
  }
  // Contracts.
  const world = {
    res: game.res, rep: game.rep,
    surveyedByKind: (t) => surveyedByKind(game, t),
    surveyedInSector: (i) => surveyedInSector(game, i),
  };
  const done = updateContracts(game.contracts, world, game.stats);
  for (const c of done) {
    game.rep += c.rep;
    setMessage(game, `CONTRACT COMPLETE: ${c.name} (+${c.reward} cr, REP +${c.rep})`, 5);
    game.logbook.entries.push({ sol: game.stats.sol, text: `Contract complete: ${c.name} (+${c.reward} cr)` });
    sfx.contract();
  }
  const failed = expireContracts(game.contracts, game.stats.sol);
  for (const name of failed) {
    setMessage(game, `CONTRACT FAILED (deadline): ${name}`, 5);
    game.logbook.entries.push({ sol: game.stats.sol, text: `Contract failed: ${name} — deadline passed` });
  }
  // Anomalies.
  for (const a of game.sector.anomalies) {
    const d = Math.hypot(a.x - game.ship.x, a.y - game.ship.y);
    if (a.kind === 'derelict' && !a.looted && d < 80) {
      a.looted = true;
      game.res.credits += a.reward;
      game.stats.creditsEarned += a.reward;
      game.stats.derelicts += 1;
      game.logbook.entries.push({ sol: game.stats.sol, text: `Boarded ${a.name}: +${a.reward} cr salvage` });
      setMessage(game, `DERELICT BOARDED: +${a.reward} cr salvage`, 5);
      sfx.contract();
    }
    if (a.kind === 'wormhole' && d < a.r) {
      const next = (game.sectorIndex + 1) % 6;
      game.stats.wormholes += 1;
      game.logbook.entries.push({ sol: game.stats.sol, text: `Rode a wormhole to ${generateSector(game.seed, next).name}` });
      gotoSector(game, next);
      setMessage(game, 'WORMHOLE — jumped a sector!', 5);
      break;
    }
  }
  // Medals.
  const newMedals = checkMedals(game.logbook, game.stats, game);
  for (const m of newMedals) setMessage(game, `MEDAL — ${m}`, 4);
  // Win / lose.
  if (game.mode === 'charter' && game.stats.contractsDone >= 12) {
    game.won = true; game.screen = SCREEN_OVER;
  } else if (game.mode === 'trial') {
    if (game.stats.surveyed >= 10) { game.won = true; game.screen = SCREEN_OVER; }
    else if (game.stats.sol > 12) { game.lost = true; game.screen = SCREEN_OVER; }
  }
  if (game.ship.hull <= 0) { game.lost = true; game.screen = SCREEN_OVER; }
  if (game.ship.fuel <= 0 && Math.hypot(game.ship.vx, game.ship.vy) < 5) {
    setMessage(game, 'OUT OF FUEL — drifting. Slingshot or restart (ENTER).', 4);
  }
}

function snapshot(game) {
  return {
    seed: game.seed, mode: game.mode, sectorIndex: game.sectorIndex,
    ship: { ...game.ship }, res: { ...game.res }, rep: game.rep,
    contracts: game.contracts, medals: [...game.logbook.medals],
    log: game.logbook.entries.slice(-60),
    stats: { ...game.stats }, timeSec: game.timeSec,
    surveyedKinds: { ...game.surveyedKinds }, surveyedBySector: { ...game.surveyedBySector },
    sectorStates: game.sectorStates,
    upgrades: [...game.ownedUpgrades],
  };
}

function restore(game, snap) {
  game.sectorIndex = snap.sectorIndex;
  game.sector = generateSector(snap.seed, snap.sectorIndex);
  Object.assign(game.ship, snap.ship);
  Object.assign(game.res, snap.res);
  game.rep = snap.rep;
  game.contracts = snap.contracts;
  game.logbook.medals = new Set(snap.medals);
  game.logbook.entries = snap.log || [];
  Object.assign(game.stats, snap.stats);
  game.timeSec = snap.timeSec;
  game.surveyedKinds = snap.surveyedKinds || {};
  game.surveyedBySector = snap.surveyedBySector || {};
  game.sectorStates = snap.sectorStates || {};
  game.ownedUpgrades = new Set(snap.upgrades || []);
  const saved = game.sectorStates[game.sectorIndex];
  if (saved) {
    for (const p of game.sector.planets) {
      if (saved.scanned.includes(p.id)) p.scanned = true;
      if (saved.surveyed.includes(p.id)) p.surveyed = true;
    }
  }
  // Re-apply owned upgrades (they live on the ship already via snapshot).
  game.screen = SCREEN_PLAY;
}

// ---- browser boot ----
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const selftest = params.get('selftest');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(seed, 'charter');
const renderer = createRenderer(canvas);

function announce(message) { status.textContent = message; }

function refreshEcon() {
  const sell = sellCargoPreview();
  game.econ = {
    refuel: refuelCost(game.ship),
    repair: repairCost(game.ship),
    sellTotal: sell.total,
    sellLines: sell.lines,
    upgrades: upgradeCatalog(game.ownedUpgrades),
  };
}
// Sell preview without spending: compute from a copy.
function sellCargoPreview() {
  const copy = { ...game.res };
  const out = sellCargo(copy);
  return out;
}

game.ownedUpgrades = new Set();

function openDock() {
  refreshEcon();
  game.panel = 'dock';
  sfx.dock();
  announce(`Docked at ${game.sector.outpost.name}.`);
}

function closePanels() { game.panel = null; }

function startMode(mode) {
  const fresh = createGame(seed, mode);
  // Keep the same canvas/renderer; swap state wholesale.
  Object.keys(game).forEach((k) => delete game[k]);
  Object.assign(game, fresh);
  game.screen = SCREEN_PLAY;
  game.logbook.entries.push({ sol: 1, text: `Charter begun — mode ${mode.toUpperCase()}. Outpost ahead, fuel ${START_FUEL}.` });
  announce(`Playing ${mode}. Thrust with WASD, hold Space to scan.`);
  ensureAudio();
}

function runShot(name) {
  const scene = stageShot(name, game);
  game.screen = scene.screen;
  game.panel = scene.panel || null;
  let painted = 0;
  function paint() {
    renderer.draw(game, game.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  document.title = `shot-ready ${name}`;
  requestAnimationFrame(paint);
}

function runSelftest() {
  const result = runPureSelftest();
  // Integration: drive a real charter through the real step function.
  const g = createGame(777, 'charter');
  g.screen = SCREEN_PLAY;
  const integ = [];
  try {
    for (let i = 0; i < 3600; i += 1) {
      stepGame(g, { up: i % 120 < 60, left: false, right: i % 120 >= 60, down: false, boost: false, scanHeld: false, auto: null }, STEP);
    }
    integ.push({ name: 'integration-60s', ok: g.stats.timeSec >= 59 && g.stats.distance > 0, detail: `timeSec=${g.stats.timeSec.toFixed(1)} distance=${Math.floor(g.stats.distance)}u sol=${g.stats.sol}` });
    const before = g.stats.surveyed;
    plotRoute(g, g.sector.planets[2]);
    integ.push({ name: 'integration-route', ok: !!g.route && g.route.points.length > 0, detail: `fuel ${g.route.fuel} · ETA ${g.route.etaSol} sol` });
    const m = acceptContract(g.contracts, 'c01', g.stats.sol);
    integ.push({ name: 'integration-contract', ok: g.contracts.active.length === 1, detail: m });
    gotoSector(g, 1);
    integ.push({ name: 'integration-sector', ok: g.sectorIndex === 1 && g.sector.planets.length === 14, detail: g.sector.name });
    void before;
  } catch (err) {
    integ.push({ name: 'integration-60s', ok: false, detail: String(err && err.message || err) });
  }
  result.checks.push(...integ);
  result.pass = result.checks.every((c) => c.ok);
  window.__selftest = result;
  document.title = result.pass ? 'selftest PASS' : 'selftest FAIL';
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = JSON.stringify(result, null, 2);
  document.body.appendChild(pre);
  canvas.style.display = 'none';
}

if (selftest) { runSelftest(); }
else if (shot) { runShot(shot); }
else runGame();

function runGame() {
  const input = createInput(canvas);
  let accumulator = 0;
  let last = performance.now();
  let saveTimer = 0;
  const prevHeld = new Set();

  function pressed(code) {
    const now = input.held(code);
    const was = prevHeld.has(code);
    if (now) prevHeld.add(code); else prevHeld.delete(code);
    return now && !was;
  }

  function digitPressed() {
    // Returns 0-11 for keys 1..9,0,-,= pressed this frame, else -1.
    const codes = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
    for (let i = 0; i < codes.length; i += 1) {
      if (pressed(codes[i])) return i;
    }
    return -1;
  }

  function nearOutpost() {
    return Math.hypot(game.sector.outpost.x - game.ship.x, game.sector.outpost.y - game.ship.y) < 140;
  }

  function handleActions() {
    const actions = input.takeActions();
    const dir = input.direction();
    // Title screen: pick a mode.
    if (game.screen === SCREEN_TITLE) {
      const d = digitPressed();
      if (d >= 0 && d < GAME_MODES.length) startMode(GAME_MODES[d].id);
      if (pressed('KeyL') && game.hasSave) {
        const snap = loadGame();
        if (snap) {
          restore(game, snap);
          setMessage(game, 'Saved charter continued.', 4);
          announce('Continued saved game.');
        }
      }
      return;
    }
    if (game.screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startMode(game.mode);
      return;
    }
    // Panels first.
    if (game.panel === 'dock') {
      if (actions & (ACTION_DOCK | ACTION_PAUSE)) { closePanels(); return; }
      if (pressed('KeyR')) {
        const cost = refuelCost(game.ship);
        if (cost <= 0) setMessage(game, 'Tank already full.', 3);
        else if (game.res.credits < cost) setMessage(game, `Need ${cost} cr to refuel — have ${game.res.credits}.`, 4);
        else { game.res.credits -= cost; game.ship.fuel = game.ship.fuelMax; game.stats.refuels += 1; setMessage(game, `Refuelled to ${game.ship.fuelMax} (−${cost} cr).`, 4); refreshEcon(); }
      }
      if (pressed('KeyT')) {
        if (game.mode === 'iron') { setMessage(game, 'IRONCLAD: hull damage is permanent — no repairs.', 4); }
        else {
          const cost = repairCost(game.ship);
          if (cost <= 0) setMessage(game, 'Hull already at 100%.', 3);
          else if (game.res.credits < cost) setMessage(game, `Need ${cost} cr to repair — have ${game.res.credits}.`, 4);
          else { game.res.credits -= cost; game.ship.hull = game.ship.hullMax; setMessage(game, `Hull repaired to 100% (−${cost} cr).`, 4); refreshEcon(); }
        }
      }
      if (pressed('KeyG')) {
        const out = sellCargo(game.res);
        if (out.total <= 0) setMessage(game, 'Cargo hold is empty.', 3);
        else { game.stats.creditsEarned += out.total; setMessage(game, `Sold cargo for ${out.total} cr.`, 4); refreshEcon(); }
      }
      const d = digitPressed();
      if (d >= 0 && d < 8) {
        const u = game.econ.upgrades[d];
        if (u && !u.owned) {
          const msg = buyUpgrade(game.ship, game.res, u.id);
          if (msg.startsWith('Fitted')) game.ownedUpgrades.add(u.id);
          setMessage(game, msg, 4);
          refreshEcon();
        }
      }
      return;
    }
    if (game.panel === 'board') {
      if (actions & (ACTION_BOARD | ACTION_PAUSE)) { closePanels(); return; }
      const d = digitPressed();
      if (d >= 0 && d < game.contracts.available.length) {
        const c = game.contracts.available[d];
        const msg = acceptContract(game.contracts, c.id, game.stats.sol);
        setMessage(game, msg, 4);
        if (msg.startsWith('Accepted')) sfx.contract();
      }
      return;
    }
    if (game.panel === 'map') {
      if (actions & (ACTION_MAP | ACTION_PAUSE)) { closePanels(); return; }
      if (actions & ACTION_NEXT_SECTOR) tryNextSector();
      return;
    }
    // Play screen.
    if (actions & ACTION_PAUSE) {
      game.screen = SCREEN_PAUSED;
      saveGame(snapshot(game));
      announce('Paused.');
      return;
    }
    if (actions & ACTION_DOCK && nearOutpost()) { openDock(); return; }
    if (actions & ACTION_BOARD) { game.panel = 'board'; return; }
    if (actions & ACTION_MAP) { game.panel = 'map'; return; }
    if (actions & ACTION_NEXT_SECTOR) { tryNextSector(); return; }
    if (actions & ACTION_SURVEY) {
      const msg = startSurvey(game.scan, game.ship, game.sector);
      if (msg) setMessage(game, msg, 3);
    }
    const click = input.takeClick();
    if (click) {
      const wx = game.ship.x + (click.x - 640) / 0.9;
      const wy = game.ship.y + (click.y - 400) / 0.9;
      let best = null; let bestD = 90;
      for (const p of game.sector.planets) {
        const d = Math.hypot(p.x - wx, p.y - wy);
        if (d < bestD) { bestD = d; best = p; }
      }
      const od = Math.hypot(game.sector.outpost.x - wx, game.sector.outpost.y - wy);
      if (od < 90) plotRoute(game, game.sector.outpost);
      else if (best) plotRoute(game, best);
    }
    void dir;
  }

  function tryNextSector() {
    const next = game.sectorIndex + 1;
    if (next >= 6) { setMessage(game, 'Far Lantern is the last sector — the atlas ends here.', 4); return; }
    const need = 4 * next;
    if (game.rep < need) { setMessage(game, `Sector ${next + 1} needs REP ${need} — have ${game.rep}. Finish contracts.`, 4); return; }
    gotoSector(game, next);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (game.screen === SCREEN_PLAY && !game.panel) {
      const dir = input.direction();
      while (accumulator >= STEP) {
        const auto = game.ship.autopilot && game.routeTarget ? { x: game.routeTarget.x, y: game.routeTarget.y } : null;
        stepGame(game, { ...dir, scanHeld: dir.scanHeld, auto }, STEP);
        accumulator -= STEP;
        if (game.screen !== SCREEN_PLAY) break;
      }
      setThrustHum(dir.left || dir.right || dir.up || dir.down);
    } else {
      accumulator = 0;
      setThrustHum(false);
    }
    if (game.screen === SCREEN_PAUSED && (input.takeActions() & (ACTION_PAUSE | ACTION_CONFIRM))) {
      game.screen = SCREEN_PLAY;
      announce('Playing.');
    }
    saveTimer += 1;
    if (saveTimer > 600 && game.screen === SCREEN_PLAY) {
      saveTimer = 0;
      saveGame(snapshot(game));
    }
    renderer.draw(game, game.screen);
  }

  announce('Starlight Charter. Pick a mode: 1 Charter, 2 Free Survey, 3 Time Trial, 4 Ironclad.');
  requestAnimationFrame(frame);
}
