// EMBERWATCH — world.js
// One job: the island itself — where everything sits, what can be gathered,
// what can be built, and the decorative pines and rocks. Seeded, so a shot
// with seed 1 always shows the same island.
import { CFG } from './config.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed) {
  const rng = mulberry32(seed);
  // Driftwood on the two beaches.
  const driftwood = [];
  for (let i = 0; i < 3; i++) driftwood.push({ x: range(rng, 70, 300), y: CFG.GROUND_Y - 6, taken: false });
  for (let i = 0; i < 3; i++) driftwood.push({ x: range(rng, 980, 1220), y: CFG.GROUND_Y - 6, taken: false });
  // Mushrooms in the pine shade.
  const mushrooms = [
    { x: 350, y: CFG.GROUND_Y - 4, taken: false },
    { x: 940, y: CFG.GROUND_Y - 4, taken: false },
  ];
  // Decorative pines (dwarf pines) and rocks — never interactable.
  const pines = [];
  for (const x of [95, 150, 1120, 1180]) pines.push({ x, s: range(rng, 0.85, 1.15) });
  for (const x of [330, 950]) pines.push({ x, s: range(rng, 0.7, 0.9) });
  const rocks = [];
  for (let i = 0; i < 9; i++) rocks.push({ x: range(rng, 30, 1250), y: CFG.GROUND_Y + range(rng, 14, 52), r: range(rng, 4, 10) });
  return {
    driftwood,
    mushrooms,
    pines,
    rocks,
    trap: { x: CFG.TRAP_X, y: 512, ready: false, timer: 8 },
    bushes: [
      { x: CFG.BUSH_A_X, y: CFG.GROUND_Y - 6, berries: 3 },
      { x: CFG.BUSH_B_X, y: CFG.GROUND_Y - 6, berries: 3 },
    ],
    barricades: CFG.BARRICADE_SPOTS.map((x) => ({ x, y: CFG.GROUND_Y, built: null })),
    thorns: CFG.TRAP_SPOTS.map((x) => ({ x, y: CFG.GROUND_Y, armed: false })),
    firepit: { x: CFG.FIREPIT_X, y: CFG.GROUND_Y, lit: false },
  };
}

// Morning reset: a few things wash up / regrow overnight.
export function newDayWorld(world, rng) {
  let washed = 0;
  for (const d of world.driftwood) {
    if (d.taken && washed < 2) {
      d.taken = false;
      washed++;
    }
  }
  for (const m of world.mushrooms) m.taken = false;
  for (const b of world.bushes) b.berries = Math.min(3, b.berries + 1);
  world.trap.ready = false;
  world.trap.timer = 8;
  return world;
}
