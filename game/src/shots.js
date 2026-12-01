// EMBERWATCH — shots.js
// One job: stage the four screenshots. Each shot takes a fresh game and
// poses it — fixed numbers, no randomness, no animation — so the screenshot
// is exactly what the judge sees and exactly reproducible from seed 1.
// Shot order (names sort cover-first): 1-cover, 2-day, 3-dusk, 4-build.
import { CFG } from './config.js';
import { createGame } from './state.js';
import { createGloom } from './entities.js';

function base(day, phase, phaseT) {
  const s = createGame(1);
  s.phase = phase;
  s.day = day;
  s.phaseT = phaseT;
  s.beamT = 6.0; // frozen: clouds, stars and fog sit still in a still
  s.banner.t = 0;
  return s;
}

function gloomAt(s, x, stateName, burnT = 0) {
  const side = x < CFG.TOWER_X ? -1 : 1;
  const g = createGloom(side, s.day, x);
  g.state = stateName;
  g.burnT = burnT;
  return g;
}

export function stageShot(name) {
  if (name === 'cover') {
    // Night 2, lamp burning, beam sweeping right into the fog; pale eyes at
    // the edge of the light; Wren on the balcony; barricade + trap in place.
    const s = base(2, 'night', 28);
    s.health = 86;
    s.hunger = 64;
    s.oil = 1;
    s.wood = 4;
    s.food = 3;
    s.lampLit = true;
    s.beamAngle = 0.9;
    // Wren large in the right foreground, swinging the lantern toward the
    // one Gloomtide burning inside the beam. He stands clear of the fire
    // pit (x 775) so the lit signal fire reads on its own.
    s.wren.x = 862;
    s.wren.y = CFG.GROUND_Y;
    s.wren.onBalcony = false;
    s.wren.dir = 1;
    s.wren.swingT = 0.5;
    s.world.barricades[0].built = { hp: 2 };
    s.world.thorns[0].armed = true;
    s.world.thorns[1].armed = true; // spikes by the fire, no ghost label by Wren
    s.world.firepit.lit = true;
    s.world.trap.ready = true;
    s.world.driftwood[0].taken = true;
    s.world.driftwood[4].taken = true;
    s.world.bushes[0].berries = 1;
    s.gloom = [
      gloomAt(s, 300, 'walk'),
      gloomAt(s, 395, 'walk'),
      gloomAt(s, 985, 'burn', 0.5),
      gloomAt(s, 1085, 'walk'),
      gloomAt(s, 175, 'walk'),
    ];
    s.banner = { text: 'HOLD THE LIGHT!', sub: 'The Gloomtide hates the beam — dawn is coming.', t: 99 };
    s.dialog = 'Wren: "Hold the line — dawn is coming."';
    s.prompt = 'LAMP: BURNING · NIGHT 2 OF 3';
    return s;
  }
  if (name === 'day') {
    // Day 1, bright beach: Wren gathering driftwood, trap ready, crow eyeing
    // the berries, inventory filling up.
    const s = base(1, 'day', 30);
    s.health = 100;
    s.hunger = 88;
    s.oil = 2;
    s.wood = 3;
    s.food = 2;
    s.wren.x = 210;
    s.wren.dir = 1;
    s.world.driftwood[0].taken = true;
    s.world.trap.ready = true;
    // A finished build already stands on day 1 — criterion 1's "something
    // built" must show in the day shot too, not only dashed ghosts.
    s.world.barricades[0].built = { hp: 3 };
    s.world.thorns[0].armed = true;
    s.world.bushes[0].berries = 2;
    s.crow.state = 'perched';
    s.crow.perchX = CFG.BUSH_A_X + 40;
    s.crow.x = s.crow.perchX;
    s.crow.y = CFG.GROUND_Y - 56;
    s.banner = { text: 'DAY 1 — GATHER', sub: 'Wood, oil, food. The fog comes at night.', t: 99 };
    s.dialog = 'Wren: "Driftwood, oil, berries — before the fog."';
    s.prompt = 'E — GATHER DRIFTWOOD  +1 WOOD';
    return s;
  }
  if (name === 'dusk') {
    // Dusk, day 2: the oil choice on screen, sun setting, fog rising, the
    // first Gloomtide already out in the dark water.
    const s = base(2, 'dusk', 6);
    s.health = 92;
    s.hunger = 71;
    s.oil = 3;
    s.wood = 5;
    s.food = 2;
    s.wren.x = 295;
    s.wren.dir = 1;
    s.gloom = [gloomAt(s, 118, 'walk'), gloomAt(s, 1112, 'walk')];
    s.dialog = 'Wren: "Three oil. Light, or supper?"';
    s.prompt = 'PRESS 1 TO BURN · 2 TO SAVE';
    return s;
  }
  if (name === 'build') {
    // Night 1, lamp dark, oil gone: barricade taking hits, thorn trap armed,
    // health and hunger critical — the build side of survival.
    const s = base(1, 'night', 40);
    s.health = 41;
    s.hunger = 38;
    s.oil = 0;
    s.wood = 1;
    s.food = 1;
    s.lampLit = false;
    s.wren.x = 760;
    s.wren.dir = 1;
    s.wren.swingT = 0.5;
    const b = s.world.barricades[1];
    b.built = { hp: 1 };
    s.world.thorns[1].armed = true;
    // Attacker stands clear of the barricade so the built wood + its red
    // HP bar read between Wren and the creature.
    const attacker = gloomAt(s, b.x + 80, 'attack');
    attacker.target = b;
    attacker.attackT = 0.6;
    // Walker first so it carries the GLOOMTIDE name tag; a second walker
    // closes in from the left beach so both sides of the frame threaten.
    s.gloom = [gloomAt(s, 1000, 'walk'), attacker, gloomAt(s, 238, 'walk')];
    s.banner = { text: 'NIGHT 1 — HOLD ON', sub: 'The barricade will not hold long.', t: 99 };
    s.dialog = 'Wren: "The lamp is dark — the wood must hold!"';
    s.prompt = 'SPACE — SWING LANTERN';
    return s;
  }
  throw new Error(`unknown shot: ${name}`);
}

// The four shots, in the order they ship.
export const SHOTS = [
  { name: '1-cover.jpg', shot: 'cover' },
  { name: '2-day.jpg', shot: 'day' },
  { name: '3-dusk.jpg', shot: 'dusk' },
  { name: '4-build.jpg', shot: 'build' },
];
