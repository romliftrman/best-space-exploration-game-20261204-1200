// Seeded random: every sector, name and orbit is fixed by its seed, so a shot
// staged today renders the same frame tomorrow.
export function createRandom(seed) {
  let a = seed >>> 0;
  if (a === 0) a = 0x9e3779b9;
  function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range: (lo, hi) => lo + (hi - lo) * next(),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

const NAME_A = ['Ka', 'Vel', 'Thra', 'Oss', 'Mir', 'Zel', 'Cor', 'Ash', 'Bel', 'Nyx', 'Tal', 'Rho', 'Ith', 'Sol', 'Umb', 'Pha'];
const NAME_B = ['ara', 'eth', 'ion', 'ara', 'une', 'oth', 'is', 'aan', 'or', 'yx', 'iel', 'ara', 'os', 'en', 'ia', 'um'];
const NAME_C = [' Prime', ' Minor', ' Major', ' II', ' III', ' IV', '', '', '', ''];

export function makeWorldName(rng) {
  return rng.pick(NAME_A) + rng.pick(NAME_B) + rng.pick(NAME_C);
}
