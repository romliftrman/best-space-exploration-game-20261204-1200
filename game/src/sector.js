// Sector generation: one star, 14 worlds on slow orbits, one outpost, and a
// handful of anomalies (derelict stations, wormholes, asteroid fields). All of it
// is a pure function of (seed, sectorIndex) — the same seed always builds the
// same sky, which is what makes ?shot= deterministic.
import { KIND_KEYS, PLANET_KINDS, SECTOR_NAMES, WORLD_SIZE, WORLDS_PER_SECTOR } from './config.js';
import { createRandom, makeWorldName } from './random.js';

const STAR_COLORS = ['#ffd9a0', '#ffb36b', '#fff3c4', '#ff9d7a', '#cfe4ff', '#ffe9b0'];

export function generateSector(seed, sectorIndex) {
  const rng = createRandom((seed ^ (sectorIndex * 2654435761)) >>> 0);
  const cx = WORLD_SIZE / 2;
  const cy = WORLD_SIZE / 2;
  const star = {
    x: cx, y: cy, r: 150 + rng.range(0, 60),
    color: STAR_COLORS[sectorIndex % STAR_COLORS.length],
    mass: 26000,
  };
  const planets = [];
  const usedAngles = [];
  for (let i = 0; i < WORLDS_PER_SECTOR; i += 1) {
    const orbitR = 420 + i * 185 + rng.range(-40, 40);
    let angle = rng.range(0, Math.PI * 2);
    // Keep neighbours apart on the same ring so the chart stays readable.
    for (let tries = 0; tries < 8; tries += 1) {
      const clash = usedAngles.some((a) => Math.abs(((a - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.35 && Math.abs(a - angle) < 10);
      if (!clash) break;
      angle = rng.range(0, Math.PI * 2);
    }
    usedAngles.push(angle);
    const kind = rng.pick(KIND_KEYS);
    const def = PLANET_KINDS[kind];
    const r = kind === 'gas' ? rng.range(52, 68) : rng.range(20, 42);
    planets.push({
      id: `s${sectorIndex}p${i}`,
      name: makeWorldName(rng),
      kind, label: def.label, color: def.color,
      r, mass: 900 + r * 22,
      orbitR, angle,
      speed: (rng.chance(0.5) ? 1 : -1) * rng.range(0.008, 0.02),
      x: cx + Math.cos(angle) * orbitR,
      y: cy + Math.sin(angle) * orbitR,
      scanned: false, surveyed: false,
      yield: { ...def.yield },
      hazard: def.hazard,
      scanTime: def.scanTime,
      ring: kind === 'gas' || rng.chance(0.18),
    });
  }
  // Outpost sits on a quiet orbit, always reachable.
  const outAngle = rng.range(0, Math.PI * 2);
  const outpost = {
    name: `Outpost ${SECTOR_NAMES[sectorIndex].split(' ')[0]}-${sectorIndex + 1}`,
    x: cx + Math.cos(outAngle) * 900,
    y: cy + Math.sin(outAngle) * 900,
    r: 34,
  };
  const anomalies = [];
  if (rng.chance(0.85)) {
    anomalies.push({ kind: 'derelict', name: 'Derelict ' + makeWorldName(rng), x: rng.range(600, WORLD_SIZE - 600), y: rng.range(600, WORLD_SIZE - 600), r: 26, looted: false, reward: 150 });
  }
  if (rng.chance(0.7)) {
    anomalies.push({ kind: 'wormhole', name: 'Wormhole', x: rng.range(800, WORLD_SIZE - 800), y: rng.range(800, WORLD_SIZE - 800), r: 40, used: false });
  }
  const fields = rng.int(1, 2);
  for (let i = 0; i < fields; i += 1) {
    anomalies.push({ kind: 'asteroids', name: 'Asteroid Field', x: rng.range(700, WORLD_SIZE - 700), y: rng.range(700, WORLD_SIZE - 700), r: rng.range(180, 300), rocks: rng.int(14, 26) });
  }
  return {
    index: sectorIndex,
    name: SECTOR_NAMES[sectorIndex],
    seed,
    star, planets, outpost, anomalies,
    // Background stars for the parallax field.
    stars: Array.from({ length: 260 }, () => ({
      x: rng.range(0, WORLD_SIZE), y: rng.range(0, WORLD_SIZE),
      r: rng.range(0.6, 2.2), tw: rng.range(0, Math.PI * 2),
    })),
  };
}

export function advanceSector(sector, dt) {
  for (const p of sector.planets) {
    p.angle += p.speed * dt;
    p.x = sector.star.x + Math.cos(p.angle) * p.orbitR;
    p.y = sector.star.y + Math.sin(p.angle) * p.orbitR;
  }
}
