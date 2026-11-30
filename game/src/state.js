// EMBERWATCH — state.js
// One job: the whole game state machine — phases, resources, interactions,
// win/lose. Rendering reads this; it never writes back.
import { CFG, NAMES } from './config.js';
import { createWorld, newDayWorld } from './world.js';
import { createWren, createGloom, createCrow, moveWren, updateGloom } from './entities.js';
import { mulberry32, clamp } from './random.js';
import { sfxPickup, sfxBuild, sfxEat, sfxLamp, sfxHit, sfxGloom, sfxWin, sfxLose, setWind, setMuted, isMuted } from './audio.js';

// Dusk-choice buttons, in screen coordinates — render draws them, update
// reads the clicks. Kept here so both agree on one truth.
export const CHOICE_BUTTONS = {
  burn: { x: 380, y: 380, w: 240, h: 60 },
  save: { x: 660, y: 380, w: 240, h: 60 },
};

export function createGame(seed) {
  const rng = mulberry32(seed);
  return {
    seed,
    rng,
    phase: 'title', // title | day | dusk | night | won | lost
    day: 1,
    phaseT: 0,
    health: 100,
    hunger: 100,
    wood: 0,
    oil: 1,
    food: 1,
    lampLit: false,
    beamAngle: -Math.PI / 2,
    beamT: 0,
    world: createWorld(seed),
    wren: createWren(),
    gloom: [],
    crow: createCrow(),
    spawned: 0,
    spawnT: 0,
    choice: null, // dusk choice: 'burn' | 'save'
    banner: { text: 'EMBERWATCH', sub: NAMES.TAGLINE, t: 4 },
    dialog: 'Wren: "Three nights. Keep the light alive."',
    hurtCooldown: 0,
    prompt: '',
    loseReason: '',
    endT: 0,
    stats: { gathered: 0, built: 0, gloomBurned: 0, nights: 0 },
  };
}

function setBanner(s, text, sub, t = 3.2) {
  s.banner = { text, sub, t };
}

function startDay(s) {
  s.phase = 'day';
  s.phaseT = 0;
  s.lampLit = false;
  s.choice = null;
  setBanner(s, `DAY ${s.day} — GATHER`, 'Wood, oil, food. The fog comes at night.');
  setWind(0.05);
}

function startDusk(s) {
  s.phase = 'dusk';
  s.phaseT = 0;
  setBanner(s, 'DUSK — CHOOSE', 'Burn oil for light, or save it for the dawn?');
  setWind(0.08);
}

function startNight(s) {
  s.phase = 'night';
  s.phaseT = 0;
  s.spawned = 0;
  s.spawnT = 2;
  s.gloom = [];
  if (s.choice === 'burn' && s.oil >= CFG.LAMP_OIL_COST) {
    s.oil -= CFG.LAMP_OIL_COST;
    s.lampLit = true;
  }
  setBanner(s, 'NIGHT FALLS — HOLD THE LIGHT!', s.lampLit ? 'The lamp burns. The Gloomtide hates it.' : 'No lamp tonight. Barricades and nerve.');
  setWind(0.14);
  sfxGloom();
}

function endNight(s) {
  s.stats.nights++;
  if (s.day >= 3) {
    loseGame(s, 'The ship passed in the dark — no fire to guide it home.');
    return;
  }
  s.day++;
  newDayWorld(s.world, s.rng);
  startDay(s);
}

function winGame(s) {
  s.phase = 'won';
  s.endT = 0;
  sfxWin();
  setWind(0.03);
}

function loseGame(s, reason) {
  if (s.phase === 'lost' || s.phase === 'won') return;
  s.phase = 'lost';
  s.endT = 0;
  s.loseReason = reason;
  sfxLose();
  setWind(0.02);
}

// What the E key (or a click) does right now, and the prompt line for it.
function nearestAction(s) {
  const w = s.wren;
  if (w.climbing || w.onBalcony) {
    if (w.onBalcony && s.phase === 'night' && !s.lampLit && s.oil >= CFG.LAMP_OIL_COST) {
      return { key: 'L', label: `LIGHT THE LAMP — ${CFG.LAMP_OIL_COST} OIL`, run: () => lightLamp(s) };
    }
    if (w.onBalcony && s.lampLit) return { key: '', label: 'The lamp burns — the beam is yours.', run: null };
    return { key: '', label: '', run: null };
  }
  const near = (x, r) => Math.abs(w.x - x) < r;
  for (const d of s.world.driftwood) {
    if (!d.taken && near(d.x, 48)) {
      return { key: 'E', label: 'GATHER DRIFTWOOD  +1 WOOD', run: () => { d.taken = true; s.wood++; s.stats.gathered++; sfxPickup(); } };
    }
  }
  for (const m of s.world.mushrooms) {
    if (!m.taken && near(m.x, 48)) {
      return { key: 'E', label: 'PICK MUSHROOM  +1 FOOD', run: () => { m.taken = true; s.food++; s.stats.gathered++; sfxPickup(); } };
    }
  }
  for (const b of s.world.bushes) {
    if (b.berries > 0 && near(b.x, 52)) {
      return { key: 'E', label: 'PICK BERRIES  +1 FOOD', run: () => { b.berries--; s.food++; s.stats.gathered++; sfxPickup(); } };
    }
  }
  if (s.world.trap.ready && near(s.world.trap.x, 60)) {
    return { key: 'E', label: 'HAUL THE FISH TRAP  +1 OIL', run: () => { s.world.trap.ready = false; s.world.trap.timer = 12; s.oil++; s.stats.gathered++; sfxPickup(); } };
  }
  if (s.phase === 'night' && s.day === 3 && !s.world.firepit.lit && near(s.world.firepit.x, 60)) {
    if (s.wood >= CFG.SIGNAL_WOOD_COST && s.oil >= CFG.SIGNAL_OIL_COST) {
      return { key: 'E', label: `LIGHT THE SIGNAL FIRE — ${CFG.SIGNAL_WOOD_COST} WOOD + ${CFG.SIGNAL_OIL_COST} OIL`, run: () => lightSignal(s) };
    }
    return { key: '', label: `SIGNAL FIRE NEEDS ${CFG.SIGNAL_WOOD_COST} WOOD + ${CFG.SIGNAL_OIL_COST} OIL`, run: null };
  }
  if (s.crow.state === 'perched' && near(s.crow.perchX, 90)) {
    return { key: 'E', label: 'SHOO THE CROW!', run: () => shooCrow(s) };
  }
  return { key: '', label: '', run: null };
}

function lightLamp(s) {
  s.oil -= CFG.LAMP_OIL_COST;
  s.lampLit = true;
  sfxLamp();
  setBanner(s, 'THE LAMP BURNS', 'The beam sweeps the fog. Hold it till dawn.');
}

function lightSignal(s) {
  s.wood -= CFG.SIGNAL_WOOD_COST;
  s.oil -= CFG.SIGNAL_OIL_COST;
  s.world.firepit.lit = true;
  setBanner(s, 'THE SIGNAL BURNS!', 'A light on Gallowlight Rock — the ship turns!');
  setTimeout(() => winGame(s), 1600);
}

function shooCrow(s) {
  s.crow.state = 'flee';
  s.crow.awayT = 14;
  s.dialog = 'Wren: "Not my berries, thief!"';
}

function updateCrow(s, dt) {
  const c = s.crow;
  if (s.phase !== 'day') {
    if (c.state === 'perched') c.state = 'away';
    return;
  }
  if (c.state === 'away') {
    c.awayT -= dt;
    if (c.awayT <= 0) {
      const bush = s.world.bushes.find((b) => b.berries > 0) || s.world.bushes[0];
      c.perchX = bush.x + 40;
      c.x = c.perchX;
      c.y = CFG.GROUND_Y - 34;
      c.state = 'perched';
      c.stealT = CFG.CROW_STEAL_EVERY;
      s.dialog = 'Wren: "That crow again — it wants the berries."';
    }
    return;
  }
  if (c.state === 'perched') {
    c.stealT -= dt;
    if (c.stealT <= 0) {
      c.stealT = CFG.CROW_STEAL_EVERY;
      if (s.food > 0) {
        s.food--;
        s.dialog = 'The crow snatched food from your pack!';
      } else {
        const bush = s.world.bushes.find((b) => b.berries > 0);
        if (bush) bush.berries--;
        s.dialog = 'The crow stole berries from the bush!';
      }
    }
    return;
  }
  // flee
  c.x += 260 * dt;
  c.y -= 120 * dt;
  if (c.y < -40) {
    c.state = 'away';
    c.awayT = 16;
    c.x = -100;
  }
}

export function updateGame(s, input, dt) {
  if (input.wasPressed('KeyM')) setMuted(!isMuted());
  if (s.phase === 'title') {
    if (input.wasPressed('Enter') || input.clicked) {
      s.phase = 'day';
      s.phaseT = 0;
      setBanner(s, 'DAY 1 — GATHER', 'Wood, oil, food. The fog comes at night.');
      setWind(0.05);
    }
    return;
  }
  if (s.phase === 'won' || s.phase === 'lost') {
    s.endT += dt;
    if (input.wasPressed('KeyR')) {
      const fresh = createGame(s.seed);
      Object.keys(fresh).forEach((k) => { s[k] = fresh[k]; });
    }
    return;
  }

  s.phaseT += dt;
  if (s.banner.t > 0) s.banner.t -= dt;
  if (s.hurtCooldown > 0) s.hurtCooldown -= dt;
  if (s.wren.hurtT > 0) s.wren.hurtT -= dt;
  if (s.wren.swingT > 0) s.wren.swingT -= dt;

  // Hunger always drains; starving drains health.
  s.hunger = clamp(s.hunger - CFG.HUNGER_DRAIN_PER_SEC * dt, 0, 100);
  if (s.hunger <= 0) s.health -= 2 * dt;
  if (s.health <= 0) {
    s.health = 0;
    loseGame(s, 'Wren fell in the dark — the light went out with them.');
    return;
  }

  // Phase clock.
  if (s.phase === 'day' && s.phaseT >= CFG.DAY_LEN) startDusk(s);
  else if (s.phase === 'dusk' && s.phaseT >= CFG.DUSK_LEN) startNight(s);
  else if (s.phase === 'night' && s.phaseT >= CFG.NIGHT_LEN) endNight(s);
  if (s.phase === 'lost' || s.phase === 'won') return;

  // Lamp beam sweeps while lit.
  s.beamT += dt;
  if (s.lampLit) s.beamAngle = -Math.PI / 2 + Math.sin(s.beamT * 0.45) * 1.05;

  // Fish trap fills over time.
  const trap = s.world.trap;
  if (!trap.ready) {
    trap.timer -= dt;
    if (trap.timer <= 0) trap.ready = true;
  }

  moveWren(s.wren, input, dt);
  updateCrow(s, dt);

  // Night spawns.
  if (s.phase === 'night') {
    const total = CFG.GLOOM_PER_NIGHT[s.day - 1] || 3;
    if (s.spawned < total) {
      s.spawnT += dt;
      if (s.spawnT > 3.5) {
        s.spawnT = 0;
        s.spawned++;
        const side = s.spawned % 2 === 1 ? -1 : 1;
        s.gloom.push(createGloom(side, s.day, side === -1 ? 6 : 1274));
        sfxGloom();
      }
    }
    for (const g of s.gloom) updateGloom(g, s, dt);
    s.gloom = s.gloom.filter((g) => g.state !== 'dead');
  }

  // Dusk choice — keys or clicks on the panel buttons.
  if (s.phase === 'dusk' && s.choice === null) {
    const pickBurn = () => {
      if (s.oil >= CFG.LAMP_OIL_COST) {
        s.choice = 'burn';
        s.dialog = 'Wren: "Burn it. The dark is worse than hunger."';
      }
    };
    const pickSave = () => {
      s.choice = 'save';
      s.dialog = 'Wren: "Save the oil. Cook, rest, and trust the wood."';
    };
    if (input.wasPressed('Digit1')) pickBurn();
    if (input.wasPressed('Digit2')) pickSave();
    if (input.clicked) {
      const b = CHOICE_BUTTONS.burn;
      const v = CHOICE_BUTTONS.save;
      if (input.clickX >= b.x && input.clickX <= b.x + b.w && input.clickY >= b.y && input.clickY <= b.y + b.h) pickBurn();
      if (input.clickX >= v.x && input.clickX <= v.x + v.w && input.clickY >= v.y && input.clickY <= v.y + v.h) pickSave();
    }
  }

  // Actions.
  const act = nearestAction(s);
  s.prompt = act.label;
  if (input.wasPressed('KeyE') && act.run) act.run();
  if (input.clicked && act.run) {
    // Clicking near an interactable also triggers it (mouse players).
    if (Math.abs(input.clickX - s.wren.x) < 120 && Math.abs(input.clickY - s.wren.y) < 120) act.run();
  }
  if (input.wasPressed('KeyQ') && s.food > 0 && s.phase !== 'title') {
    s.food--;
    s.hunger = clamp(s.hunger + CFG.EAT_HUNGER, 0, 100);
    s.health = clamp(s.health + CFG.EAT_HEALTH, 0, 100);
    sfxEat();
    s.dialog = 'Wren eats — warmth returns to cold hands.';
  }
  if (input.wasPressed('KeyB')) {
    for (const b of s.world.barricades) {
      if (!b.built && Math.abs(s.wren.x - b.x) < 56 && s.wood >= CFG.BARRICADE_WOOD_COST) {
        s.wood -= CFG.BARRICADE_WOOD_COST;
        b.built = { hp: CFG.BARRICADE_HP };
        s.stats.built++;
        sfxBuild();
        s.dialog = 'A barricade of driftwood — it will hold, for a while.';
        break;
      }
    }
  }
  if (input.wasPressed('KeyT')) {
    for (const t of s.world.thorns) {
      if (!t.armed && Math.abs(s.wren.x - t.x) < 56 && s.wood >= CFG.THORN_WOOD_COST && s.oil >= CFG.THORN_OIL_COST) {
        s.wood -= CFG.THORN_WOOD_COST;
        s.oil -= CFG.THORN_OIL_COST;
        t.armed = true;
        s.stats.built++;
        sfxBuild();
        s.dialog = 'Thorn trap set — oiled points in the dark.';
        break;
      }
    }
  }
  if (input.wasPressed('KeyL') && s.wren.onBalcony && !s.lampLit && s.oil >= CFG.LAMP_OIL_COST) lightLamp(s);
  if (input.wasPressed('Space') && s.wren.swingT <= 0) {
    s.wren.swingT = 0.35;
    for (const g of s.gloom) {
      if (Math.abs(g.x - s.wren.x) < 80 && !s.wren.onBalcony) {
        g.x += (g.x > s.wren.x ? 1 : -1) * 130;
        g.hp -= 1;
        if (g.hp <= 0) {
          g.state = 'dead';
          s.stats.gloomBurned++;
        }
      }
    }
    sfxHit();
  }
  if (input.wasPressed('KeyR')) {
    const fresh = createGame(s.seed);
    Object.keys(fresh).forEach((k) => { s[k] = fresh[k]; });
  }
}
