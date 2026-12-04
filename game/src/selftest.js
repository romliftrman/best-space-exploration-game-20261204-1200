// Selftest: deterministic checks over the pure modules, no DOM needed.
// Run in the browser with ?selftest=1 (writes window.__selftest and the page
// title) or from Node by importing runSelftest. Every check names what it
// proved; a single FAIL fails the whole run.
import { CONTRACTS, UPGRADES, MEDALS, SECTOR_COUNT, WORLDS_PER_SECTOR } from './config.js';
import { generateSector } from './sector.js';
import { createShip, stepShip, EVENT_SLINGSHOT } from './ship.js';
import { forecastRoute } from './route.js';
import { createScanState, stepScan, cargoUsed } from './scan.js';
import { createContractState, acceptContract, updateContracts } from './contracts.js';
import { buyUpgrade, sellCargo } from './economy.js';
import { createLogbook, checkMedals } from './logbook.js';

export function runSelftest() {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok: !!ok, detail: detail || '' });

  // 1. Sectors are deterministic and complete.
  const a = generateSector(12345, 0);
  const b = generateSector(12345, 0);
  check('sector-deterministic', a.planets[0].name === b.planets[0].name && a.planets[3].x === b.planets[3].x,
    `planet[0]=${a.planets[0].name}`);
  check('sector-contents', a.planets.length === WORLDS_PER_SECTOR && a.outpost && a.star,
    `${a.planets.length} worlds, outpost ${a.outpost.name}`);
  const all = Array.from({ length: SECTOR_COUNT }, (_, i) => generateSector(12345, i));
  check('six-sectors-84-worlds', all.reduce((n, s) => n + s.planets.length, 0) === 84, '6 sectors x 14 = 84');

  // 2. Ship physics: thrust accelerates, burns fuel.
  const ship = createShip();
  const stats = { distance: 0, timeSec: 0, slingshots: 0 };
  const fuel0 = ship.fuel;
  for (let i = 0; i < 60; i += 1) stepShip(ship, a, { up: true }, 1 / 60, stats);
  check('thrust-burns-fuel', ship.fuel < fuel0 && Math.hypot(ship.vx, ship.vy) > 50,
    `fuel ${fuel0.toFixed(1)} -> ${ship.fuel.toFixed(1)}, speed ${Math.hypot(ship.vx, ship.vy).toFixed(0)} u/s`);

  // 3. Slingshot fires on a fast close pass.
  const p = a.planets[0];
  const s2 = createShip();
  s2.x = p.x + p.r * 2; s2.y = p.y; s2.vx = 0; s2.vy = 200;
  const st2 = { distance: 0, timeSec: 0, slingshots: 0 };
  let slung = false;
  for (let i = 0; i < 120; i += 1) {
    const ev = stepShip(s2, a, {}, 1 / 60, st2);
    if (ev & EVENT_SLINGSHOT) { slung = true; break; }
  }
  check('slingshot-fires', slung, `slingshots=${st2.slingshots}`);

  // 4. Route forecast returns a real estimate.
  const s3 = createShip();
  const fc = forecastRoute(s3, a, a.planets[5]);
  check('route-forecast', fc.points.length > 5 && fc.fuel >= 0 && fc.etaSol > 0,
    `points=${fc.points.length} fuel=${fc.fuel} eta=${fc.etaSol} sol slings=${fc.slingshots}`);

  // 5. Scanning reveals a world.
  const s4 = createShip();
  const target = a.planets[1];
  s4.x = target.x + target.r + 40; s4.y = target.y;
  const scan = createScanState();
  const res = { credits: 0, he3: 0, ore: 0, water: 0, crystal: 0, relic: 0 };
  const st4 = { sol: 1, scanned: 0, surveyed: 0 };
  const log = [];
  scan.scanning = true;
  let scanned = false;
  for (let i = 0; i < 60 * 12; i += 1) {
    stepScan(scan, s4, a, 1 / 60, res, st4, log);
    if (target.scanned) { scanned = true; break; }
  }
  check('scan-reveals-world', scanned, `scanned ${target.name} (${target.label}) in ${log.length} log lines`);

  // 6. Contracts accept and complete.
  const cs = createContractState();
  const msg = acceptContract(cs, 'c01', 1);
  check('contract-accept', cs.active.length === 1 && msg.startsWith('Accepted'), msg);
  const world = { res: { credits: 0 }, surveyedByKind: () => 2, surveyedInSector: () => 0 };
  const done = updateContracts(cs, world, { creditsEarned: 0, contractsDone: 0 });
  check('contract-completes', done.length === 1 && world.res.credits === 220, `reward 220 cr, done=${done.map((c) => c.name)}`);

  // 7. Economy: upgrade costs and applies; cargo sells at listed prices.
  const s5 = createShip();
  const r5 = { credits: 500, he3: 10, ore: 0, water: 0, crystal: 0, relic: 0 };
  const bought = buyUpgrade(s5, r5, 'tank');
  check('upgrade-buys', s5.fuelMax === 160 && r5.credits === 320, bought);
  const sold = sellCargo(r5);
  check('cargo-sells', sold.total === 90 && r5.credits === 410, `10 He-3 x 9 = 90 cr`);
  check('cargo-used', cargoUsed({ he3: 3, ore: 4, water: 0, crystal: 0, relic: 0 }) === 7, '3+4=7');

  // 8. Medals fire on stats.
  const lb = createLogbook();
  const earned = checkMedals(lb, { sol: 1, surveyed: 1, contractsDone: 0, slingshots: 0, creditsEarned: 0, relicsTotal: 0, he3Total: 0, oreTotal: 0, waterTotal: 0, crystalTotal: 0, wormholes: 0, derelicts: 0, refuels: 0, distance: 0 }, { res: { credits: 0, relic: 0 }, sectorIndex: 0 });
  check('medal-first-world', earned.includes('First World') && lb.medals.size === 1, earned.join(', '));

  // 9. Content counts match the title.
  check('content-counts', CONTRACTS.length === 12 && UPGRADES.length === 8 && MEDALS.length === 24,
    `12 contracts, 8 upgrades, 24 medals`);

  const pass = checks.every((c) => c.ok);
  return { pass, checks };
}
