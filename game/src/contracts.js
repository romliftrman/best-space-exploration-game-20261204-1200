// Charter contracts: the job board. Accept up to 3 at a time; each has a
// deadline in sols and pays credits + reputation on completion. Deliver
// contracts complete at an outpost; survey/chart/relic ones complete the
// moment their count is met. Expired contracts fail and are logged.
import { CONTRACTS } from './config.js';

export function createContractState() {
  return {
    available: CONTRACTS.map((c) => ({ ...c, acceptedSol: null, progress: 0 })),
    active: [],
    done: [],
    failed: [],
  };
}

export function acceptContract(state, id, sol) {
  if (state.active.length >= 3) return 'Charter board is full — 3 active max';
  const c = state.available.find((x) => x.id === id);
  if (!c) return null;
  c.acceptedSol = sol;
  state.available = state.available.filter((x) => x.id !== id);
  state.active.push(c);
  return `Accepted: ${c.name} — ${c.text} (due Sol ${sol + c.deadline})`;
}

/** Recompute progress from the world state; returns completed contracts. */
export function updateContracts(state, world, stats) {
  const done = [];
  for (const c of [...state.active]) {
    if (c.kind === 'survey') {
      c.progress = world.surveyedByKind(c.type);
    } else if (c.kind === 'chart') {
      c.progress = world.surveyedInSector(c.sector);
    } else if (c.kind === 'relic') {
      c.progress = world.res.relic || 0;
    } else if (c.kind === 'deliver') {
      c.progress = Math.min(c.count, world.res[c.res] || 0);
    }
    if (c.progress >= c.count) {
      state.active = state.active.filter((x) => x.id !== c.id);
      state.done.push(c);
      world.res.credits += c.reward;
      stats.creditsEarned += c.reward;
      stats.contractsDone += 1;
      if (c.kind === 'deliver') world.res[c.res] -= c.count;
      done.push(c);
    }
  }
  return done;
}

/** Fail contracts past their deadline. Returns failed names. */
export function expireContracts(state, sol) {
  const failed = [];
  for (const c of [...state.active]) {
    if (c.acceptedSol !== null && sol > c.acceptedSol + c.deadline) {
      state.active = state.active.filter((x) => x.id !== c.id);
      state.failed.push(c);
      failed.push(c.name);
    }
  }
  return failed;
}
