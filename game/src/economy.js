// Upgrades and the outpost economy. Outposts sell fuel and hull, buy cargo at
// fixed prices, and fit the 8 upgrades. Every price is shown before you pay;
// nothing here spends without a click.
import { FUEL_PRICE, REPAIR_PRICE, RES_PRICES, UPGRADES } from './config.js';
import { cargoUsed } from './scan.js';

export function upgradeCatalog(owned) {
  return UPGRADES.map((u) => ({ ...u, owned: owned.has(u.id) }));
}

export function buyUpgrade(ship, res, id) {
  const u = UPGRADES.find((x) => x.id === id);
  if (!u) return null;
  if (res.credits < u.cost) return `Need ${u.cost} cr for ${u.name} — have ${res.credits}`;
  res.credits -= u.cost;
  u.apply(ship);
  return `Fitted ${u.name} (−${u.cost} cr): ${u.text}`;
}

export function refuelCost(ship) {
  return Math.ceil((ship.fuelMax - ship.fuel) * FUEL_PRICE);
}

export function repairCost(ship) {
  return Math.ceil((ship.hullMax - ship.hull) * REPAIR_PRICE);
}

export function sellCargo(res) {
  let total = 0;
  const lines = [];
  for (const [k, price] of Object.entries(RES_PRICES)) {
    const n = res[k] || 0;
    if (n > 0) {
      total += n * price;
      lines.push(`${n} ${k.toUpperCase()} × ${price} = ${n * price} cr`);
      res[k] = 0;
    }
  }
  if (total > 0) res.credits += total;
  return { total, lines };
}

export function cargoSummary(res, ship) {
  return `${cargoUsed(res)}/${ship.cargoMax} cargo`;
}
