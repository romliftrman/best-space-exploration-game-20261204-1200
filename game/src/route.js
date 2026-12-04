// Route planner: click a world and the game forecasts the trip before you fly
// it. A ghost ship is stepped through the real gravity field with a simple
// thrust-toward-target pilot, and the forecast reports fuel, ETA in sols and
// how many slingshots the route threads. A route is a decision, not a line.
import { SOL_SECONDS, WORLD_SIZE } from './config.js';

const FORECAST_STEPS = 60 * 40; // 40 simulated seconds
const STEP = 1 / 60;

/** Simulate the ghost. Returns {points, fuel, etaSol, slingshots, arrived}. */
export function forecastRoute(ship, sector, target) {
  const ghost = {
    x: ship.x, y: ship.y, vx: ship.vx, vy: ship.vy,
    fuel: ship.fuel, slingshots: 0,
  };
  const points = [];
  let arrived = false;
  const cooldown = new Map();
  for (let i = 0; i < FORECAST_STEPS; i += 1) {
    const dx = target.x - ghost.x; const dy = target.y - ghost.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < target.r + 40) { arrived = true; break; }
    let ax = 0; let ay = 0;
    const bodies = [sector.star, ...sector.planets];
    for (const b of bodies) {
      const bx = b.x - ghost.x; const by = b.y - ghost.y;
      const bd2 = bx * bx + by * by; const bd = Math.sqrt(bd2) || 1;
      const pull = (b === sector.star ? 420000 : 90000 * (b.mass / 1400)) / Math.max(bd2, b.r * b.r);
      ax += (bx / bd) * pull; ay += (by / bd) * pull;
    }
    // Ghost pilot: thrust toward the target, but ease off when fast and close.
    const speed = Math.hypot(ghost.vx, ghost.vy);
    const want = Math.min(170, Math.max(40, d * 0.25));
    if (speed < want && ghost.fuel > 0) {
      ax += (dx / d) * 170; ay += (dy / d) * 170;
      ghost.fuel = Math.max(0, ghost.fuel - 0.8 * STEP);
    }
    ghost.vx += ax * STEP; ghost.vy += ay * STEP;
    ghost.vx *= 0.9995; ghost.vy *= 0.9995;
    ghost.x += ghost.vx * STEP; ghost.y += ghost.vy * STEP;
    for (const p of sector.planets) {
      const pd = Math.hypot(p.x - ghost.x, p.y - ghost.y);
      const cd = cooldown.get(p.id) || 0;
      if (pd < p.r * 2.4 && speed > 90 && cd <= 0) {
        ghost.vx *= 1.18; ghost.vy *= 1.18;
        ghost.slingshots += 1;
        cooldown.set(p.id, 4);
      }
    }
    for (const [k, v] of cooldown) cooldown.set(k, v - STEP);
    if (i % 6 === 0) points.push({ x: ghost.x, y: ghost.y });
    if (ghost.x < 0 || ghost.x > WORLD_SIZE || ghost.y < 0 || ghost.y > WORLD_SIZE) break;
  }
  const seconds = points.length * 6 * STEP;
  return {
    points,
    fuel: Math.max(0, Math.ceil(ship.fuel - ghost.fuel)),
    etaSol: Math.max(0.1, +(seconds / SOL_SECONDS).toFixed(1)),
    slingshots: ghost.slingshots,
    arrived,
  };
}

/** Nearest scannable body to the ship, or null. */
export function nearestBody(ship, sector, maxDist) {
  let best = null; let bestD = maxDist;
  for (const p of sector.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
