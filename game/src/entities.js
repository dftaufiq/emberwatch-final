// EMBERWATCH — entities.js
// One job: the living things — Wren the keeper, the Gloomtide, the crow —
// their shapes (numbers) and their small behaviours. No drawing here.
import { CFG } from './config.js';
import { clamp } from './random.js';

export function createWren() {
  return {
    x: 560,
    y: CFG.GROUND_Y,
    dir: 1,
    climbing: false,
    onBalcony: false,
    walkPhase: 0,
    swingT: 0,
    hurtT: 0,
  };
}

export function createGloom(side, day, x) {
  return {
    x,
    y: CFG.GROUND_Y,
    side, // -1 walks in from the left sea, +1 from the right sea
    speed: CFG.GLOOM_SPEED[day - 1] || 40,
    hp: 3,
    state: 'walk', // walk | attack | burn | dead
    attackT: 0,
    target: null, // barricade being attacked
    burnT: 0,
    bobPhase: Math.random() * 6.28,
    eyes: 2, // pale eyes — the threat you see first
  };
}

export function createCrow() {
  return {
    x: -100,
    y: 200,
    state: 'away', // away | perched | flee
    perchX: 0,
    stealT: 0,
    awayT: 6,
  };
}

// Move Wren left/right on the ground, or up/down the tower ladder.
export function moveWren(wren, input, dt) {
  const left = input.isDown('ArrowLeft') || input.isDown('KeyA');
  const right = input.isDown('ArrowRight') || input.isDown('KeyD');
  const up = input.isDown('ArrowUp') || input.isDown('KeyW');
  const down = input.isDown('ArrowDown') || input.isDown('KeyS');
  const nearLadder = Math.abs(wren.x - CFG.LADDER_X) < 34 && !wren.onBalcony;
  const nearTop = wren.onBalcony;
  if (wren.climbing) {
    if (up) {
      wren.y -= CFG.CLIMB_SPEED * dt;
      wren.walkPhase += dt * 8;
    } else if (down) {
      wren.y += CFG.CLIMB_SPEED * dt;
      wren.walkPhase += dt * 8;
    }
    if (wren.y <= CFG.BALCONY_Y) {
      wren.y = CFG.BALCONY_Y;
      wren.climbing = false;
      wren.onBalcony = true;
    }
    if (wren.y >= CFG.GROUND_Y) {
      wren.y = CFG.GROUND_Y;
      wren.climbing = false;
    }
    return;
  }
  if (nearLadder && up && !nearTop) {
    wren.climbing = true;
    wren.x = CFG.LADDER_X;
    return;
  }
  if (nearTop && down) {
    wren.onBalcony = false;
    wren.climbing = true;
    wren.x = CFG.LADDER_X;
    wren.y = CFG.BALCONY_Y + 2;
    return;
  }
  let dx = 0;
  if (left) dx -= 1;
  if (right) dx += 1;
  if (dx !== 0) {
    wren.dir = dx;
    wren.x = clamp(wren.x + dx * CFG.WALK_SPEED * dt, 44, 1236);
    wren.walkPhase += dt * 10;
  }
}

// A Gloomtide walks toward the tower door, stops to chew a barricade, and
// burns away inside the lamp beam.
export function updateGloom(g, state, dt) {
  if (g.state === 'dead') return;
  const lamp = state.lampLit;
  const beam = state.beamAngle;
  if (lamp) {
    const dx = g.x - CFG.LAMP_X;
    const dy = g.y - 30 - CFG.LAMP_Y;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);
    let diff = Math.abs(ang - beam);
    if (diff > Math.PI) diff = 2 * Math.PI - diff;
    if (dist < CFG.BEAM_RANGE && diff < CFG.BEAM_HALF_ANGLE) {
      g.state = 'burn';
      g.burnT += dt;
      if (g.burnT > 0.9) {
        g.state = 'dead';
        state.stats.gloomBurned++;
        return;
      }
      return; // burning creatures stop walking
    }
    if (g.state === 'burn') g.state = 'walk';
  }
  // Thorn trap underfoot.
  for (const t of state.world.thorns) {
    if (t.armed && Math.abs(g.x - t.x) < 26) {
      t.armed = false;
      g.hp -= CFG.THORN_DAMAGE;
      if (g.hp <= 0) {
        g.state = 'dead';
        state.stats.gloomBurned++;
        return;
      }
    }
  }
  // A standing barricade between the creature and the tower gets chewed.
  if (g.state !== 'attack') {
    for (const b of state.world.barricades) {
      if (b.built && Math.abs(g.x - b.x) < 34 && Math.sign(CFG.TOWER_X - g.x) === Math.sign(b.x - g.x)) {
        g.state = 'attack';
        g.target = b;
        g.attackT = 0;
        break;
      }
    }
  }
  if (g.state === 'attack') {
    g.attackT += dt;
    if (g.attackT > 1.2) {
      g.attackT = 0;
      g.target.built.hp -= 1;
      if (g.target.built.hp <= 0) {
        g.target.built = null;
        g.state = 'walk';
        g.target = null;
      }
    }
    return;
  }
  const dir = g.side === -1 ? 1 : -1; // left spawn walks right, right spawn walks left
  g.x += dir * g.speed * dt;
  g.bobPhase += dt * 3;
  // Reached the keeper on the ground: hurt them (cooldown on the state).
  const w = state.wren;
  if (!w.onBalcony && !w.climbing && Math.abs(g.x - w.x) < 30 && state.hurtCooldown <= 0) {
    state.health -= CFG.GLOOM_HIT_DAMAGE;
    state.hurtCooldown = CFG.GLOOM_HIT_COOLDOWN;
    w.hurtT = 0.5;
  }
}
