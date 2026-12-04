// STARLIGHT CHARTER — tuning and content tables.
// One original mechanic: slingshot route-plotting. Thrust burns fuel; a close pass
// around a planet is free speed. Every route is a decision: fuel, time and hull.
// Numbers in the title come from here: 6 sectors, 84 worlds, 12 contracts,
// 8 upgrades, 24 medals, 4 modes.

export const STEP = 1 / 60;
export const WORLD_SIZE = 6400;
export const SECTOR_COUNT = 6;
export const WORLDS_PER_SECTOR = 14;
export const SOL_SECONDS = 24;
export const SAVE_KEY = 'starlight-charter-save-v1';

export const SECTOR_NAMES = [
  'Veil Reach', 'Ember Drift', 'Pale March',
  'Kestrel Deep', 'Hollow Choir', 'Far Lantern',
];

// Planet kinds: what a scan reveals and what a survey hauls home.
export const PLANET_KINDS = {
  terran:   { label: 'Terran',    color: '#5fb87a', yield: { water: 14, ore: 6 },  hazard: null,        scanTime: 2.2 },
  ocean:    { label: 'Ocean',     color: '#3f8fd2', yield: { water: 22 },           hazard: null,        scanTime: 2.0 },
  desert:   { label: 'Desert',    color: '#d2a24f', yield: { ore: 12, water: 4 },   hazard: 'heat',      scanTime: 2.4 },
  ice:      { label: 'Ice',       color: '#bfe3ef', yield: { water: 18, ore: 4 },   hazard: 'cold',      scanTime: 2.4 },
  gas:      { label: 'Gas Giant', color: '#d98a5f', yield: { he3: 26 },             hazard: 'storm',     scanTime: 3.0 },
  volcanic: { label: 'Volcanic',  color: '#e05a3a', yield: { ore: 20, crystal: 4 }, hazard: 'heat',      scanTime: 2.8 },
  barren:   { label: 'Barren',    color: '#9a938a', yield: { ore: 10 },             hazard: null,        scanTime: 1.8 },
  toxic:    { label: 'Toxic',     color: '#8fc25a', yield: { crystal: 8, ore: 6 },  hazard: 'toxic',     scanTime: 2.8 },
  crystal:  { label: 'Crystal',   color: '#c98fe8', yield: { crystal: 18 },         hazard: null,        scanTime: 2.6 },
  relic:    { label: 'Relic World', color: '#e8d27a', yield: { relic: 1, crystal: 6 }, hazard: 'ward',   scanTime: 3.4 },
};

export const KIND_KEYS = Object.keys(PLANET_KINDS);

export const HAZARDS = {
  heat:  { label: 'HEAT',  dmg: 6,  text: 'heat wash scorches the hull' },
  cold:  { label: 'COLD',  dmg: 4,  text: 'cryo shear cracks a panel' },
  storm: { label: 'STORM', dmg: 8,  text: 'storm shear tears the shielding' },
  toxic: { label: 'TOXIC', dmg: 7,  text: 'corrosive cloud eats the plating' },
  ward:  { label: 'WARD',  dmg: 10, text: 'the old ward bites back' },
};

// The 12 charter contracts. kind: survey | deliver | chart | relic.
export const CONTRACTS = [
  { id: 'c01', name: 'First Light Census', kind: 'survey', type: 'terran', count: 2, reward: 220, rep: 2, deadline: 14, text: 'Survey 2 Terran worlds' },
  { id: 'c02', name: 'Blue Harvest', kind: 'survey', type: 'ocean', count: 3, reward: 300, rep: 3, deadline: 18, text: 'Survey 3 Ocean worlds' },
  { id: 'c03', name: 'Helium Run', kind: 'deliver', res: 'he3', count: 40, reward: 420, rep: 3, deadline: 20, text: 'Deliver 40 He-3 to an outpost' },
  { id: 'c04', name: 'Cold Store', kind: 'survey', type: 'ice', count: 3, reward: 280, rep: 2, deadline: 16, text: 'Survey 3 Ice worlds' },
  { id: 'c05', name: 'Furnace Crew', kind: 'survey', type: 'volcanic', count: 2, reward: 340, rep: 3, deadline: 18, text: 'Survey 2 Volcanic worlds' },
  { id: 'c06', name: 'Ore Ledger', kind: 'deliver', res: 'ore', count: 60, reward: 380, rep: 3, deadline: 22, text: 'Deliver 60 Ore to an outpost' },
  { id: 'c07', name: 'Chart the Veil', kind: 'chart', sector: 0, count: 8, reward: 500, rep: 4, deadline: 24, text: 'Survey 8 worlds in Veil Reach' },
  { id: 'c08', name: 'Crystal Cut', kind: 'survey', type: 'crystal', count: 2, reward: 460, rep: 4, deadline: 20, text: 'Survey 2 Crystal worlds' },
  { id: 'c09', name: 'Old Things', kind: 'relic', count: 2, reward: 900, rep: 5, deadline: 30, text: 'Recover 2 Relics' },
  { id: 'c10', name: 'Deep Water', kind: 'deliver', res: 'water', count: 80, reward: 360, rep: 3, deadline: 22, text: 'Deliver 80 Water to an outpost' },
  { id: 'c11', name: 'Far Lantern Run', kind: 'chart', sector: 5, count: 6, reward: 700, rep: 5, deadline: 28, text: 'Survey 6 worlds in Far Lantern' },
  { id: 'c12', name: 'Grand Charter', kind: 'survey', type: null, count: 20, reward: 1200, rep: 6, deadline: 40, text: 'Survey any 20 worlds' },
];

// The 8 ship upgrades sold at outposts.
export const UPGRADES = [
  { id: 'tank',    name: 'Long Tank',      cost: 180, text: '+60 max fuel', apply: (s) => { s.fuelMax += 60; } },
  { id: 'engine',  name: 'Ion Engine Mk II', cost: 260, text: '+35% thrust', apply: (s) => { s.thrustMul *= 1.35; } },
  { id: 'scanner', name: 'Deep Scanner',   cost: 240, text: '+70% scan range, 2x scan speed', apply: (s) => { s.scanRange *= 1.7; s.scanMul *= 2; } },
  { id: 'cargo',   name: 'Cargo Racks',    cost: 200, text: '+50 cargo', apply: (s) => { s.cargoMax += 50; } },
  { id: 'shield',  name: 'Ablative Shield', cost: 300, text: 'hazard damage halved', apply: (s) => { s.shield = true; } },
  { id: 'scoop',   name: 'He-3 Scoop',     cost: 320, text: 'refuel free at gas giants', apply: (s) => { s.scoop = true; } },
  { id: 'auto',    name: 'Autopilot',      cost: 280, text: 'hold route: thrust follows the plot', apply: (s) => { s.autopilot = true; } },
  { id: 'burner',  name: 'Afterburner',    cost: 360, text: 'Shift = 3x burst thrust', apply: (s) => { s.burner = true; } },
];

// The 24 survey medals.
export const MEDALS = [
  { id: 'm01', name: 'First World', text: 'Survey your first world' },
  { id: 'm02', name: 'Ten Worlds', text: 'Survey 10 worlds' },
  { id: 'm03', name: 'Twenty-Five Worlds', text: 'Survey 25 worlds' },
  { id: 'm04', name: 'Fifty Worlds', text: 'Survey 50 worlds' },
  { id: 'm05', name: 'Full Atlas', text: 'Survey all 84 worlds' },
  { id: 'm06', name: 'First Contract', text: 'Complete a charter contract' },
  { id: 'm07', name: 'Three Contracts', text: 'Complete 3 contracts' },
  { id: 'm08', name: 'Six Contracts', text: 'Complete 6 contracts' },
  { id: 'm09', name: 'Grand Charter', text: 'Complete all 12 contracts' },
  { id: 'm10', name: 'First Relic', text: 'Recover a relic' },
  { id: 'm11', name: 'Relic Hunter', text: 'Recover 5 relics' },
  { id: 'm12', name: 'Slingshot', text: 'Slingshot around a planet' },
  { id: 'm13', name: 'Ten Slingshots', text: 'Slingshot 10 times' },
  { id: 'm14', name: 'Rich', text: 'Hold 1,000 credits at once' },
  { id: 'm15', name: 'Tycoon', text: 'Earn 5,000 credits in total' },
  { id: 'm16', name: 'Gas Miner', text: 'Scoop 100 He-3 in total' },
  { id: 'm17', name: 'Rock Hound', text: 'Haul 200 Ore in total' },
  { id: 'm18', name: 'Ice Water', text: 'Haul 200 Water in total' },
  { id: 'm19', name: 'Crystal Hand', text: 'Haul 60 Xenocrystal in total' },
  { id: 'm20', name: 'Far Traveller', text: 'Reach sector 6, Far Lantern' },
  { id: 'm21', name: 'Wormhole Rider', text: 'Ride a wormhole' },
  { id: 'm22', name: 'Derelict Boarding', text: 'Board a derelict station' },
  { id: 'm23', name: 'Full Tanks', text: 'Refuel to a full tank 10 times' },
  { id: 'm24', name: 'Century', text: 'Fly 100,000 units' },
];

export const GAME_MODES = [
  { id: 'charter', name: 'CHARTER', text: '12 contracts, deadlines, reputation. The full game.' },
  { id: 'free', name: 'FREE SURVEY', text: 'No deadlines. Wander, scan, haul.' },
  { id: 'trial', name: 'TIME TRIAL', text: 'Chart 10 worlds in 12 sols.' },
  { id: 'iron', name: 'IRONCLAD', text: 'Hull damage is permanent. One ship, no mercy.' },
];

export const RES_PRICES = { he3: 9, ore: 5, water: 4, crystal: 22, relic: 400 };
export const FUEL_PRICE = 2; // credits per unit of fuel
export const REPAIR_PRICE = 3; // credits per hull point
export const START_CREDITS = 120;
export const START_FUEL = 100;
