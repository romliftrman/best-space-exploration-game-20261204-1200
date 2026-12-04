// Screenshot scenes behind ?shot=cover|survey|contract|map.
// Each scene plays the real game forward from a fresh charter with a simple
// autopilot (steer toward the nearest unscanned world, brake in scan range,
// hold scan, survey when revealed), so the frame is what a real session looks
// like and the same seed always gives the same frame. Nothing is drawn by hand
// for a shot: the renderer paints exactly what the sim produced.
import { STEP } from './config.js';
import { stepGame, plotRoute } from './main.js';
import { acceptContract } from './contracts.js';
import { startSurvey } from './scan.js';
import { SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Bang-bang pilot: returns the input for this step. */
function pilotInput(game) {
  const ship = game.ship;
  const input = { left: false, right: false, up: false, down: false, boost: false, scanHeld: false, auto: null };
  if (game.scan.harvesting) return input;
  // Nearest world worth visiting.
  let target = null; let bestD = Infinity;
  for (const p of game.sector.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target) return input;
  const dx = target.x - ship.x; const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy) || 1;
  // In scan range of an unscanned world: hold station off its surface and
  // hold the scan. Too close and the planet's pull drags the ship in.
  if (dist - target.r < ship.scanRange && !target.scanned) {
    if (dist - target.r < 80) {
      const ax = (ship.x - target.x) / dist; const ay = (ship.y - target.y) / dist;
      input.left = ax < -0.3; input.right = ax > 0.3;
      input.up = ay < -0.3; input.down = ay > 0.3;
      return input;
    }
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 25) {
      input.left = ship.vx > 8; input.right = ship.vx < -8;
      input.up = ship.vy > 8; input.down = ship.vy < -8;
    }
    input.scanHeld = true;
    return input;
  }
  // Scanned and in range: survey it.
  if (target.scanned && dist - target.r < ship.scanRange) {
    startSurvey(game.scan, ship, game.sector);
    return input;
  }
  // Steer: desired velocity toward the target, capped by distance.
  // First, keep clear of any world we are about to blunder into.
  for (const p of game.sector.planets) {
    const pd = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
    if (pd < 90 && p !== target) {
      const ax = (ship.x - p.x) / (Math.hypot(p.x - ship.x, p.y - ship.y) || 1);
      const ay = (ship.y - p.y) / (Math.hypot(p.x - ship.x, p.y - ship.y) || 1);
      input.left = ax < -0.3; input.right = ax > 0.3;
      input.up = ay < -0.3; input.down = ay > 0.3;
      return input;
    }
  }
  const want = Math.min(230, Math.max(60, dist * 0.55));
  const dvx = (dx / dist) * want - ship.vx;
  const dvy = (dy / dist) * want - ship.vy;
  input.left = dvx < -25; input.right = dvx > 25;
  input.up = dvy < -25; input.down = dvy > 25;
  // Keep clear of the star.
  const star = game.sector.star;
  const sd = Math.hypot(star.x - ship.x, star.y - ship.y);
  if (sd < star.r + 320) {
    const ox = (ship.x - star.x) / (sd || 1); const oy = (ship.y - star.y) / (sd || 1);
    input.left = ox < -0.3; input.right = ox > 0.3;
    input.up = oy < -0.3; input.down = oy > 0.3;
  }
  return input;
}

function runFor(game, seconds, stopWhen) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepGame(game, pilotInput(game), STEP);
    if (game.screen !== SCREEN_PLAY) break;
    if (stopWhen && stopWhen(game)) break;
  }
}

/**
 * Stage the named scene and return the screen/panel to draw over it.
 * The charter is played from its real start (fuel topped up at the outpost
 * first, as a player would before leaving dock).
 */
export function stageShot(name, game) {
  game.screen = SCREEN_PLAY;
  game.ship.fuel = game.ship.fuelMax;
  if (name === 'survey') {
    // First finish one real survey (log, cargo, medals), then stop mid-scan
    // on the next world so the frame shows both a history and a scan in flight.
    let phase = 0;
    runFor(game, 300, (g) => {
      if (phase === 0 && g.stats.surveyed >= 1) phase = 1;
      return phase === 1 && g.scan.target && g.scan.progress >= 0.7;
    });
    return { screen: SCREEN_PLAY, panel: null };
  }
  if (name === 'contract') {
    acceptContract(game.contracts, 'c01', game.stats.sol);
    acceptContract(game.contracts, 'c02', game.stats.sol);
    acceptContract(game.contracts, 'c04', game.stats.sol);
    runFor(game, 150);
    game.panel = 'board';
    return { screen: SCREEN_PLAY, panel: 'board' };
  }
  if (name === 'map') {
    runFor(game, 60);
    let far = null; let bestD = -1;
    for (const p of game.sector.planets) {
      const d = Math.hypot(p.x - game.ship.x, p.y - game.ship.y);
      if (d > bestD) { bestD = d; far = p; }
    }
    if (far) plotRoute(game, far);
    game.panel = 'map';
    return { screen: SCREEN_PLAY, panel: 'map' };
  }
  if (name === 'start') {
    return { screen: SCREEN_TITLE, panel: null };
  }
  // cover: a long real flight — scans, surveys, slingshots, a plotted route.
  runFor(game, 200);
  let far = null; let bestD = -1;
  for (const p of game.sector.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(p.x - game.ship.x, p.y - game.ship.y);
    if (d > bestD) { bestD = d; far = p; }
  }
  if (far) plotRoute(game, far);
  return { screen: SCREEN_PLAY, panel: null };
}
