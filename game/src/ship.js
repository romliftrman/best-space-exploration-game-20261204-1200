// Ship physics: thrust, gravity wells, and the slingshot. Thrust costs fuel;
// gravity is free. A close pass inside a planet's slingshot band adds speed
// along the ship's motion and is logged — it is the game's central decision,
// because a good slingshot crosses a sector on almost no fuel.
import { WORLD_SIZE } from './config.js';

export function createShip() {
  return {
    x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 - 900,
    vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, fuelMax: 100,
    hull: 100, hullMax: 100,
    thrustMul: 1, scanRange: 260, scanMul: 1,
    cargoMax: 100, shield: false, scoop: false, autopilot: false, burner: false,
    thrusting: false, boosting: false,
    crashCooldown: 0,
  };
}

const GRAV = 90000;
const STAR_GRAV = 420000;

/** One fixed step of ship motion. Returns event flags. */
export function stepShip(ship, sector, input, dt, stats) {
  let events = 0;
  const thrust = 170 * ship.thrustMul;
  let ax = 0; let ay = 0;
  // Gravity: the star and every planet pull the ship.
  const bodies = [sector.star, ...sector.planets];
  for (const b of bodies) {
    const dx = b.x - ship.x; const dy = b.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    const pull = (b === sector.star ? STAR_GRAV : GRAV * (b.mass / 1400)) / Math.max(d2, b.r * b.r);
    ax += (dx / d) * pull; ay += (dy / d) * pull;
  }
  // Thrust: four directions, or autopilot following the plotted route.
  let tx = 0; let ty = 0;
  if (input.left) tx -= 1;
  if (input.right) tx += 1;
  if (input.up) ty -= 1;
  if (input.down) ty += 1;
  if (input.auto && ship.autopilot && input.autoX !== undefined) {
    const dx = input.autoX - ship.x; const dy = input.autoY - ship.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d > 60) { tx = dx / d; ty = dy / d; }
  }
  const mag = Math.hypot(tx, ty);
  ship.thrusting = false; ship.boosting = false;
  if (mag > 0 && ship.fuel > 0) {
    const boost = (input.boost && ship.burner) ? 3 : 1;
    const burn = (input.boost && ship.burner ? 2.4 : 0.8) * dt;
    ax += (tx / mag) * thrust * boost;
    ay += (ty / mag) * thrust * boost;
    ship.fuel = Math.max(0, ship.fuel - burn);
    ship.thrusting = true;
    ship.boosting = boost > 1;
    ship.angle = Math.atan2(ty, tx);
  } else if (mag > 0) {
    ship.angle = Math.atan2(ty, tx);
  }
  ship.vx += ax * dt; ship.vy += ay * dt;
  // Gentle drag so a drift always settles; space is not quite empty here.
  ship.vx *= 0.9995; ship.vy *= 0.9995;
  ship.x += ship.vx * dt; ship.y += ship.vy * dt;
  const speed = Math.hypot(ship.vx, ship.vy);
  stats.distance += speed * dt;
  // Slingshot: a fast close pass inside the band is free speed.
  for (const p of sector.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y);
    if (d < p.r * 2.4 && speed > 90 && !p.slingshotCooldown) {
      p.slingshotCooldown = 4;
      ship.vx *= 1.18; ship.vy *= 1.18;
      stats.slingshots += 1;
      events |= 1; // EVENT_SLINGSHOT
      ship.lastSling = { name: p.name, at: stats.timeSec };
    }
  }
  for (const p of sector.planets) {
    if (p.slingshotCooldown) p.slingshotCooldown = Math.max(0, p.slingshotCooldown - dt);
  }
  // Collisions: star and planets hurt; the outpost is a soft dock, not a wall.
  // A short cooldown after a hit stops one bad approach draining the whole
  // hull in a second, and a gentle touch does no damage at all.
  if (ship.crashCooldown > 0) ship.crashCooldown -= dt;
  for (const b of bodies) {
    const d = Math.hypot(b.x - ship.x, b.y - ship.y);
    if (d < b.r + 12) {
      const push = (b.r + 12 - d);
      const nx = (ship.x - b.x) / (d || 1); const ny = (ship.y - b.y) / (d || 1);
      ship.x += nx * push; ship.y += ny * push;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.6 * into * nx; ship.vy -= 1.6 * into * ny;
        if (into < -40 && ship.crashCooldown <= 0) {
          const dmg = Math.min(12, Math.abs(into) * 0.05);
          ship.hull = Math.max(0, ship.hull - dmg);
          ship.crashCooldown = 1.5;
          events |= 2; // EVENT_CRASH
          ship.lastCrash = { name: b === sector.star ? 'the star' : 'a planet', dmg };
        }
      }
    }
  }
  // The sector edge pushes back.
  if (ship.x < 60) { ship.x = 60; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_SIZE - 60) { ship.x = WORLD_SIZE - 60; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 60) { ship.y = 60; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_SIZE - 60) { ship.y = WORLD_SIZE - 60; ship.vy = -Math.abs(ship.vy) * 0.5; }
  return events;
}

export const EVENT_SLINGSHOT = 1;
export const EVENT_CRASH = 2;
