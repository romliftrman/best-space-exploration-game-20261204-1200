// Scanning and surveying. Hold SCAN near a world and the ring fills; a finished
// scan reveals the yield and writes the log. Press SURVEY to haul the yield
// aboard — hazardous worlds bite the hull unless the shield is fitted, and a
// gas giant refuels free when the scoop is fitted.
import { HAZARDS } from './config.js';

export function createScanState() {
  return { target: null, progress: 0, harvesting: null, harvestT: 0 };
}

/** Advance scanning. Returns event strings for the log. */
export function stepScan(scan, ship, sector, dt, res, stats, log) {
  const events = [];
  // Find the closest world inside scan range.
  let target = null; let bestD = ship.scanRange;
  for (const p of sector.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
    if (d < bestD) { bestD = d; target = p; }
  }
  if (!target || target.surveyed) {
    scan.target = null; scan.progress = 0;
  } else if (scan.target !== target) {
    scan.target = target; scan.progress = 0;
  }
  if (scan.target && scan.scanning) {
    const rate = (1 / scan.target.scanTime) * ship.scanMul;
    scan.progress += rate * dt;
    ship.fuel = Math.max(0, ship.fuel - 0.25 * dt);
    if (scan.progress >= 1) {
      scan.target.scanned = true;
      scan.progress = 0;
      const y = scan.target.yield;
      const parts = Object.entries(y).map(([k, v]) => `${v} ${k.toUpperCase()}`).join(', ');
      events.push(`SCAN ${scan.target.name} (${scan.target.label}): ${parts}${scan.target.hazard ? ` — hazard ${HAZARDS[scan.target.hazard].label}` : ''}`);
      log.push({ sol: stats.sol, text: `Scanned ${scan.target.name}: ${parts}` });
      stats.scanned += 1;
    }
  }
  // Harvest channel.
  if (scan.harvesting) {
    const p = scan.harvesting;
    scan.harvestT -= dt;
    if (scan.harvestT <= 0) {
      scan.harvesting = null;
      p.surveyed = true;
      let hauled = 0;
      for (const [k, v] of Object.entries(p.yield)) {
        const room = Math.max(0, ship.cargoMax - cargoUsed(res));
        const take = Math.min(v, room);
        res[k] = (res[k] || 0) + take;
        hauled += take;
      }
      stats.surveyed += 1;
      stats.creditsEarned += 0;
      if (hauled > 0) {
        events.push(`SURVEY ${p.name}: hauled ${hauled} units aboard`);
        log.push({ sol: stats.sol, text: `Surveyed ${p.name} — hauled ${hauled} units` });
      } else {
        events.push(`SURVEY ${p.name}: cargo full — nothing hauled, sell at an outpost`);
        log.push({ sol: stats.sol, text: `Surveyed ${p.name} — cargo full, nothing hauled` });
      }
      if (p.hazard) {
        const hz = HAZARDS[p.hazard];
        const dmg = ship.shield ? Math.ceil(hz.dmg / 2) : hz.dmg;
        ship.hull = Math.max(0, ship.hull - dmg);
        events.push(`HAZARD ${p.name}: ${hz.text} (−${dmg} hull)`);
        log.push({ sol: stats.sol, text: `Hazard at ${p.name}: ${hz.text} (−${dmg} hull)` });
      }
      if (p.kind === 'gas' && ship.scoop) {
        const gain = Math.min(40, ship.fuelMax - ship.fuel);
        ship.fuel += gain;
        events.push(`SCOOP ${p.name}: +${Math.round(gain)} fuel from the clouds`);
      }
    }
  }
  return events;
}

export function cargoUsed(res) {
  return (res.he3 || 0) + (res.ore || 0) + (res.water || 0) + (res.crystal || 0) + (res.relic || 0);
}

/** Begin a survey on a scanned world in range. Returns a message or null. */
export function startSurvey(scan, ship, sector) {
  for (const p of sector.planets) {
    const d = Math.hypot(p.x - ship.x, p.y - ship.y) - p.r;
    if (d < ship.scanRange && p.scanned && !p.surveyed && !scan.harvesting) {
      scan.harvesting = p;
      scan.harvestT = 2.0;
      return `Surveying ${p.name}… hold position 2.0s`;
    }
  }
  return null;
}
