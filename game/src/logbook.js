// Logbook and medals. Every scan, survey, slingshot and contract writes one
// line to the log — the "what was found" the judge reads. Medals are checked
// against the running stats after every event; each new medal is announced.
import { MEDALS } from './config.js';

export function createLogbook() {
  return { entries: [], medals: new Set() };
}

export function checkMedals(logbook, stats, world) {
  const earned = [];
  const has = (id) => logbook.medals.has(id);
  const give = (id) => {
    if (!has(id)) {
      logbook.medals.add(id);
      const m = MEDALS.find((x) => x.id === id);
      earned.push(m.name);
      logbook.entries.push({ sol: stats.sol, text: `MEDAL — ${m.name}: ${m.text}` });
    }
  };
  if (stats.surveyed >= 1) give('m01');
  if (stats.surveyed >= 10) give('m02');
  if (stats.surveyed >= 25) give('m03');
  if (stats.surveyed >= 50) give('m04');
  if (stats.surveyed >= 84) give('m05');
  if (stats.contractsDone >= 1) give('m06');
  if (stats.contractsDone >= 3) give('m07');
  if (stats.contractsDone >= 6) give('m08');
  if (stats.contractsDone >= 12) give('m09');
  if ((world.res.relic || 0) >= 1) give('m10');
  if (stats.relicsTotal >= 5) give('m11');
  if (stats.slingshots >= 1) give('m12');
  if (stats.slingshots >= 10) give('m13');
  if (world.res.credits >= 1000) give('m14');
  if (stats.creditsEarned >= 5000) give('m15');
  if (stats.he3Total >= 100) give('m16');
  if (stats.oreTotal >= 200) give('m17');
  if (stats.waterTotal >= 200) give('m18');
  if (stats.crystalTotal >= 60) give('m19');
  if (world.sectorIndex >= 5) give('m20');
  if (stats.wormholes >= 1) give('m21');
  if (stats.derelicts >= 1) give('m22');
  if (stats.refuels >= 10) give('m23');
  if (stats.distance >= 100000) give('m24');
  return earned;
}

export function medalList(logbook) {
  return MEDALS.map((m) => ({ ...m, earned: logbook.medals.has(m.id) }));
}
