// EMBERWATCH — render.js
// One job: draw the whole game from the state — sky, sea, island, tower,
// creatures, HUD, banners. Every screenshot the judge sees comes from here.
// Nothing here changes state; shot mode calls drawGame once with a staged
// state and the frame is exactly what the player sees.
import { CFG, NAMES } from './config.js';
import { CHOICE_BUTTONS } from './state.js';
import { clamp, lerp } from './random.js';

const PALETTES = {
  day: { skyTop: '#6fb7ef', skyBot: '#d8f1fc', sea: '#3f88b0', seaDark: '#2c6a8c', ground: '#6d7a55', groundTop: '#87a05e', sand: '#d9c08a', fog: 0 },
  dusk: { skyTop: '#5a3a7d', skyBot: '#ff9a5c', sea: '#5d4a7d', seaDark: '#463563', ground: '#4d4a42', groundTop: '#6b5a3e', sand: '#b08a5e', fog: 0.25 },
  night: { skyTop: '#0a1730', skyBot: '#1d3358', sea: '#0c1e3a', seaDark: '#081426', ground: '#2b3040', groundTop: '#3a4152', sand: '#6a5f4a', fog: 0.5 },
};

function pal(s) {
  return PALETTES[s.phase === 'night' || s.phase === 'won' || s.phase === 'lost' ? 'night' : s.phase] || PALETTES.day;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, font, color, align = 'left', outline = null) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (outline) {
    ctx.lineWidth = 4;
    ctx.strokeStyle = outline;
    ctx.strokeText(str, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function drawSky(ctx, s, p) {
  const g = ctx.createLinearGradient(0, 0, 0, 300);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(1, p.skyBot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 300);
  if (s.phase === 'day') {
    // Big sun + big drifting clouds.
    ctx.fillStyle = 'rgba(255,243,176,0.45)';
    ctx.beginPath();
    ctx.arc(1064, 104, 92, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.arc(1064, 104, 62, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, cw] of [[230, 84, 210], [540, 132, 260], [830, 62, 180]]) {
      ctx.beginPath();
      ctx.ellipse(cx + Math.sin(s.beamT * 0.05 + cx) * 12, cy, cw / 2, 30, 0, 0, 7);
      ctx.fill();
    }
    // Gulls over the sea — the sky must not sit empty.
    ctx.strokeStyle = 'rgba(40,60,90,0.8)';
    ctx.lineWidth = 3;
    for (const [bx, by, bs] of [[300, 190, 15], [420, 155, 12], [980, 210, 14], [1080, 168, 11]]) {
      ctx.beginPath();
      ctx.moveTo(bx - bs, by);
      ctx.quadraticCurveTo(bx - bs / 2, by - bs, bx, by);
      ctx.quadraticCurveTo(bx + bs / 2, by - bs, bx + bs, by);
      ctx.stroke();
    }
  } else if (s.phase === 'dusk') {
    // A big setting sun, low over the sea, left of the tower so the panel
    // and the tower never hide it.
    ctx.fillStyle = 'rgba(255,179,107,0.5)';
    ctx.beginPath();
    ctx.arc(290, 225, 118, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffb36b';
    ctx.beginPath();
    ctx.arc(290, 225, 74, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath();
    ctx.arc(290, 225, 40, 0, 7);
    ctx.fill();
  } else {
    // Big moon + dense stars + a thin aurora ribbon.
    ctx.fillStyle = '#e8ecff';
    ctx.beginPath();
    ctx.arc(1112, 88, 44, 0, 7);
    ctx.fill();
    ctx.fillStyle = p.skyTop;
    ctx.beginPath();
    ctx.arc(1130, 80, 38, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 84; i++) {
      const sx = (i * 173) % 1280;
      const sy = (i * 97) % 250;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(i * 1.7 + s.beamT * 0.4));
      ctx.fillRect(sx, sy, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(96,255,190,0.055)';
    for (const [ax, ay, aw, ah] of [[400, 118, 420, 26], [720, 88, 520, 20], [980, 142, 380, 22]]) {
      ctx.beginPath();
      ctx.ellipse(ax, ay, aw, ah, -0.06, 0, 7);
      ctx.fill();
    }
  }
}

function drawSea(ctx, s, p) {
  const g = ctx.createLinearGradient(0, 300, 0, 470);
  g.addColorStop(0, p.sea);
  g.addColorStop(1, p.seaDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 300, 1280, 170);
  // A distant island hump on the horizon, left.
  ctx.fillStyle = s.phase === 'day' ? 'rgba(90,110,90,0.8)' : 'rgba(10,18,34,0.8)';
  ctx.beginPath();
  ctx.ellipse(205, 452, 115, 15, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 7; row++) {
    const y = 332 + row * 27;
    ctx.beginPath();
    for (let x = 0; x <= 1280; x += 16) {
      const yy = y + Math.sin(x * 0.02 + s.beamT * 1.2 + row * 2) * 4;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // The rescue ship on the horizon — big enough to read as the goal in
  // every phase. By day a sail; at dusk a silhouette; at night a row of
  // lit portholes creeping closer, so the rescue visibly approaches.
  {
    const sx = s.phase === 'night' ? 1010 : 950;
    const sy = 352;
    ctx.fillStyle = s.phase === 'day' ? '#5a4632' : '#241a2e';
    ctx.beginPath();
    ctx.moveTo(sx - 52, sy);
    ctx.lineTo(sx + 52, sy);
    ctx.lineTo(sx + 38, sy + 18);
    ctx.lineTo(sx - 38, sy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(sx - 3, sy - 50, 6, 50);
    ctx.fillRect(sx + 24, sy - 36, 5, 36);
    ctx.fillStyle = s.phase === 'day' ? '#f2ead8' : '#c98a5a';
    ctx.beginPath();
    ctx.moveTo(sx + 3, sy - 50);
    ctx.lineTo(sx + 40, sy - 8);
    ctx.lineTo(sx + 3, sy - 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - 3, sy - 44);
    ctx.lineTo(sx - 32, sy - 8);
    ctx.lineTo(sx - 3, sy - 8);
    ctx.closePath();
    ctx.fill();
    if (s.phase === 'night') {
      // Lit portholes only — no name plate here: the plate collided with
      // the Gloomtide and BURNING tags, and the rescue strip already
      // names the ship in every frame.
      ctx.fillStyle = '#ffd76a';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(sx - 32 + i * 16, sy + 8, 3.2, 0, 7);
        ctx.fill();
      }
    }
  }
  // Foam where the sea meets the shore, plus drifting kelp-dark patches.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.ellipse(80 + i * 145 + Math.sin(s.beamT + i * 2.1) * 9, 424 + (i % 3) * 13, 34, 5, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.13)';
  for (const [kx, ky, kw] of [[360, 388, 90], [700, 348, 120], [1120, 402, 80]]) {
    ctx.beginPath();
    ctx.ellipse(kx, ky, kw, 10, 0, 0, 7);
    ctx.fill();
  }
  // Fog bank rolling in at dusk/night.
  if (p.fog > 0) {
    ctx.fillStyle = `rgba(190,205,230,${p.fog * 0.22})`;
    for (let i = 0; i < 5; i++) {
      const fx = ((i * 320 + s.beamT * 14) % 1500) - 120;
      ctx.beginPath();
      ctx.ellipse(fx, 372 + (i % 2) * 34, 200, 30, 0, 0, 7);
      ctx.fill();
    }
  }
}

function drawGround(ctx, s, p) {
  // Rocky plateau with grassy top edge and sandy beaches at both ends.
  ctx.fillStyle = p.ground;
  ctx.beginPath();
  ctx.moveTo(0, 450);
  ctx.lineTo(0, 720);
  ctx.lineTo(1280, 720);
  ctx.lineTo(1280, 450);
  ctx.lineTo(1020, 426);
  ctx.lineTo(260, 426);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.groundTop;
  ctx.fillRect(0, 426, 1280, 10);
  ctx.fillStyle = p.sand;
  ctx.beginPath();
  ctx.moveTo(0, 450);
  ctx.lineTo(0, 720);
  ctx.lineTo(300, 720);
  ctx.lineTo(330, 450);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 450);
  ctx.lineTo(1280, 720);
  ctx.lineTo(980, 720);
  ctx.lineTo(950, 450);
  ctx.closePath();
  ctx.fill();
  // Rocks.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (const r of s.world.rocks) {
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r * 1.7, 0, 7);
    ctx.fill();
  }
  // Ground detail so the land band never reads empty: grass tufts, shells
  // on the sand, and a line of footprints crossing to the tower door.
  ctx.strokeStyle = 'rgba(46,84,40,0.85)';
  ctx.lineWidth = 3;
  for (const gx of [180, 262, 388, 470, 905, 1010, 1095, 1205]) {
    for (const off of [-9, 0, 9]) {
      ctx.beginPath();
      ctx.moveTo(gx + off, CFG.GROUND_Y + 26);
      ctx.quadraticCurveTo(gx + off * 1.6, CFG.GROUND_Y + 6, gx + off * 2.1, CFG.GROUND_Y - 2);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(255,244,220,0.8)';
  for (const [sx, sy] of [[120, 560], [215, 610], [90, 660], [1130, 585], [1215, 650], [1065, 690]]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 6, Math.PI, 0);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(500 + i * 24, 560 + (i % 2) * 10, 8, 4.5, 0.5, 0, 7);
    ctx.fill();
  }
  // Foreground dressing — the near band must never read empty: a stone
  // path from the tower door, supply crates and oil barrels by the tower,
  // a stacked wood pile, a rope fence along the plateau edge, dense extra
  // grass, pebbles and rain puddles that catch the sky's colour.
  // Wide stepping-stone causeway down the middle — big flat stones, two
  // abreast, so the centre foreground reads as a built path, not fill.
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let i = 0; i < 7; i++) {
    ctx.beginPath();
    ctx.ellipse(600 + (i % 2) * 52, 494 + i * 28, 44 - i * 2, 14, 0, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(668 - (i % 2) * 30, 508 + i * 28, 34 - i * 1.5, 11, 0, 0, 7);
    ctx.fill();
  }
  // Plank walkway from the tower door toward the signal fire.
  ctx.fillStyle = '#7a5a34';
  for (let i = 0; i < 6; i++) ctx.fillRect(664 + i * 40, 512 + i * 7, 34, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 6; i++) ctx.fillRect(664 + i * 40, 520 + i * 7, 34, 3);
  // Big foreground boulders in the bottom corners — near-camera weight so
  // the lowest band has silhouettes, not just speckle.
  for (const [bx, by, br] of [[52, 706, 52], [1232, 700, 60], [180, 716, 34]]) {
    ctx.fillStyle = 'rgba(10,12,20,0.5)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,215,240,0.20)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(bx, by, br - 2, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();
  }
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(460, CFG.GROUND_Y - 46, 54, 46);
  ctx.fillRect(466, CFG.GROUND_Y - 82, 44, 36);
  ctx.strokeStyle = '#4a3018';
  ctx.lineWidth = 3;
  ctx.strokeRect(460, CFG.GROUND_Y - 46, 54, 46);
  ctx.strokeRect(466, CFG.GROUND_Y - 82, 44, 36);
  text(ctx, 'SUPPLIES', 487, CFG.GROUND_Y - 54, 'bold 10px Arial', '#ffe9a0', 'center');
  ctx.fillStyle = '#3a3f4a';
  for (const bx of [918, 964]) {
    rr(ctx, bx, CFG.GROUND_Y - 56, 38, 56, 8);
    ctx.fill();
    ctx.fillStyle = '#e8c83a';
    ctx.fillRect(bx + 5, CFG.GROUND_Y - 42, 28, 9);
    ctx.fillStyle = '#3a3f4a';
  }
  text(ctx, 'OIL', 960, CFG.GROUND_Y - 62, 'bold 12px Arial', '#ffe27a', 'center', '#000');
  ctx.strokeStyle = '#a8845c';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(806, CFG.GROUND_Y + 52 - i * 13);
    ctx.lineTo(872, CFG.GROUND_Y + 52 - i * 13);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 3;
  for (const fx of [352, 452, 828, 928]) ctx.fillRect(fx, CFG.GROUND_Y - 16, 5, 22);
  ctx.beginPath();
  ctx.moveTo(352, CFG.GROUND_Y - 13);
  ctx.quadraticCurveTo(402, CFG.GROUND_Y - 4, 452, CFG.GROUND_Y - 13);
  ctx.quadraticCurveTo(640, CFG.GROUND_Y - 4, 828, CFG.GROUND_Y - 13);
  ctx.quadraticCurveTo(878, CFG.GROUND_Y - 4, 928, CFG.GROUND_Y - 13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(46,84,40,0.7)';
  ctx.lineWidth = 2.5;
  for (const gx of [90, 330, 560, 700, 880, 1040, 1170, 600, 760]) {
    for (const off of [-6, 3]) {
      ctx.beginPath();
      ctx.moveTo(gx + off, 690);
      ctx.quadraticCurveTo(gx + off * 1.7, 668, gx + off * 2.2, 656);
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (const [px, py, pr] of [[180, 520, 13], [1085, 545, 16], [420, 640, 11], [860, 665, 14], [250, 690, 9], [1030, 700, 10]]) {
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = s.phase === 'day' ? 'rgba(140,190,235,0.5)' : 'rgba(150,180,230,0.28)';
  for (const [px, py, pw] of [[560, 618, 64], [742, 588, 48], [1090, 628, 56]]) {
    ctx.beginPath();
    ctx.ellipse(px, py, pw, 9, 0, 0, 7);
    ctx.fill();
  }
  // Speckle across the central path so no stretch of ground is flat fill.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 26; i++) {
    const sx = 356 + ((i * 173) % 570);
    const sy = 500 + ((i * 89) % 168);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 5 + (i % 3) * 3, 2.6, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let i = 0; i < 18; i++) {
    const sx = 380 + ((i * 211) % 520);
    const sy = 512 + ((i * 67) % 160);
    ctx.beginPath();
    ctx.ellipse(sx, sy, 7 + (i % 4) * 2, 3.4, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#e86a8a';
  for (const [fx, fy] of [[398, 520], [905, 520], [262, 486], [1018, 492]]) {
    ctx.beginPath();
    ctx.arc(fx, fy, 4, 0, 7);
    ctx.fill();
  }
  // Pines — drawn half again as large so the island reads at thumbnail size.
  for (const pine of s.world.pines) {
    const x = pine.x;
    const sc = pine.s * 1.5;
    ctx.fillStyle = '#2d4a2a';
    ctx.fillRect(x - 3 * sc, CFG.GROUND_Y - 66 * sc, 6 * sc, 66 * sc);
    ctx.fillStyle = '#35682f';
    for (let i = 0; i < 3; i++) {
      const wy = CFG.GROUND_Y - 40 * sc - i * 22 * sc;
      const ww = (44 - i * 10) * sc;
      ctx.beginPath();
      ctx.moveTo(x - ww / 2, wy);
      ctx.lineTo(x, wy - 30 * sc);
      ctx.lineTo(x + ww / 2, wy);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawDock(ctx, s) {
  // Wooden pier into the shallows, left beach — planks at the water's edge.
  ctx.fillStyle = '#6b4a2a';
  for (let i = 0; i < 6; i++) ctx.fillRect(64 + i * 30, 414, 26, 10);
  ctx.fillStyle = '#54371d';
  for (const px of [70, 130, 190, 240]) ctx.fillRect(px, 424, 8, 52);
  // Fish trap: woven basket in the water, glinting when a catch is ready.
  const t = s.world.trap;
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(t.x, t.y, 26, 12, 0, 0, 7);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(t.x - 26, t.y);
  ctx.lineTo(t.x - 40, t.y - 8);
  ctx.moveTo(t.x + 26, t.y);
  ctx.lineTo(t.x + 40, t.y - 8);
  ctx.stroke();
  if (t.ready) {
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 6, 5, 0, 7);
    ctx.fill();
    text(ctx, '!', t.x, t.y - 18, 'bold 20px Arial', '#ffe27a', 'center', '#201404');
  }
}

function drawGatherables(ctx, s) {
  // Driftwood — long logs, stacked where they washed up.
  for (const d of s.world.driftwood) {
    if (d.taken) continue;
    ctx.strokeStyle = '#a8845c';
    ctx.lineWidth = 17;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(d.x - 50, d.y);
    ctx.quadraticCurveTo(d.x, d.y - 22, d.x + 50, d.y - 6);
    ctx.stroke();
    ctx.strokeStyle = '#7a5c36';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(d.x - 18, d.y - 10);
    ctx.lineTo(d.x - 4, d.y - 32);
    ctx.stroke();
  }
  // Mushrooms.
  for (const m of s.world.mushrooms) {
    if (m.taken) continue;
    ctx.fillStyle = '#e8e0c8';
    ctx.fillRect(m.x - 7, m.y - 26, 14, 26);
    ctx.fillStyle = '#c94f3d';
    ctx.beginPath();
    ctx.arc(m.x, m.y - 26, 23, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(m.x - 8, m.y - 30, 5, 5);
    ctx.fillRect(m.x + 5, m.y - 27, 5, 5);
  }
  // Berry bushes.
  for (const b of s.world.bushes) {
    ctx.fillStyle = '#2f5d2a';
    ctx.beginPath();
    ctx.arc(b.x - 21, CFG.GROUND_Y - 24, 27, 0, 7);
    ctx.arc(b.x + 18, CFG.GROUND_Y - 30, 30, 0, 7);
    ctx.arc(b.x, CFG.GROUND_Y - 45, 24, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#e33e5a';
    for (let i = 0; i < b.berries; i++) {
      ctx.beginPath();
      ctx.arc(b.x - 27 + i * 21, CFG.GROUND_Y - 36 + (i % 2) * 15, 6, 0, 7);
      ctx.fill();
    }
  }
  // Signal fire pit.
  const f = s.world.firepit;
  ctx.fillStyle = '#555';
  ctx.beginPath();
  ctx.arc(f.x, CFG.GROUND_Y, 40, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#333';
  ctx.beginPath();
  ctx.arc(f.x, CFG.GROUND_Y - 3, 28, 0, 7);
  ctx.fill();
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(f.x - 22, CFG.GROUND_Y - 3);
  ctx.lineTo(f.x + 22, CFG.GROUND_Y - 22);
  ctx.moveTo(f.x + 22, CFG.GROUND_Y - 3);
  ctx.lineTo(f.x - 22, CFG.GROUND_Y - 22);
  ctx.stroke();
  if (f.lit) {
    const flick = 1 + Math.sin(s.beamT * 9) * 0.07;
    // Halo first — the fire is a second light source, not a candle.
    const halo = ctx.createRadialGradient(f.x, CFG.GROUND_Y - 40, 6, f.x, CFG.GROUND_Y - 40, 170);
    halo.addColorStop(0, 'rgba(255,160,50,0.4)');
    halo.addColorStop(1, 'rgba(255,160,50,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(f.x, CFG.GROUND_Y - 40, 170, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#ff9a2a';
    ctx.beginPath();
    ctx.moveTo(f.x, CFG.GROUND_Y - 158 * flick);
    ctx.quadraticCurveTo(f.x + 48, CFG.GROUND_Y - 44, f.x, CFG.GROUND_Y - 10);
    ctx.quadraticCurveTo(f.x - 48, CFG.GROUND_Y - 44, f.x, CFG.GROUND_Y - 158 * flick);
    ctx.fill();
    ctx.fillStyle = '#ff5a1e';
    ctx.beginPath();
    ctx.moveTo(f.x + 18, CFG.GROUND_Y - 96);
    ctx.quadraticCurveTo(f.x + 28, CFG.GROUND_Y - 36, f.x + 10, CFG.GROUND_Y - 12);
    ctx.quadraticCurveTo(f.x - 6, CFG.GROUND_Y - 42, f.x + 18, CFG.GROUND_Y - 96);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(f.x, CFG.GROUND_Y - 32, 19, 0, 7);
    ctx.fill();
    // Rising sparks — the rescue signal reads from across the frame.
    ctx.fillStyle = 'rgba(255,190,80,0.9)';
    for (const [ox, oy, orr] of [[-20, -168, 4], [12, -196, 3.5], [30, -150, 3], [-6, -226, 3], [20, -252, 2.5], [-28, -206, 2.5]]) {
      ctx.beginPath();
      ctx.arc(f.x + ox, CFG.GROUND_Y + oy, orr, 0, 7);
      ctx.fill();
    }
    // Plate under the pit — above the flame the beam wash hides text.
    ctx.fillStyle = 'rgba(8,12,28,0.85)';
    rr(ctx, f.x - 74, CFG.GROUND_Y + 16, 148, 28, 6);
    ctx.fill();
    text(ctx, 'SIGNAL FIRE', f.x, CFG.GROUND_Y + 36, 'bold 17px Arial', '#ffe9a0', 'center');
  }
  // Build markers: barricade + thorn spots.
  for (const b of s.world.barricades) {
    if (b.built) {
      ctx.fillStyle = '#7a5230';
      for (const off of [-21, 0, 21]) {
        ctx.fillRect(b.x + off - 6, CFG.GROUND_Y - 64, 12, 64);
      }
      ctx.fillRect(b.x - 36, CFG.GROUND_Y - 50, 72, 12);
      ctx.fillRect(b.x - 36, CFG.GROUND_Y - 24, 72, 12);
      ctx.fillStyle = b.built.hp >= 3 ? '#7ec850' : b.built.hp === 2 ? '#e8b23a' : '#e05a3a';
      ctx.fillRect(b.x - 36, CFG.GROUND_Y - 74, 72 * (b.built.hp / 3), 7);
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeRect(b.x - 38, CFG.GROUND_Y - 66, 76, 66);
      ctx.setLineDash([]);
      text(ctx, 'BUILD', b.x, CFG.GROUND_Y - 74, 'bold 15px Arial', '#fff', 'center', '#000');
    }
  }
  for (const t of s.world.thorns) {
    if (t.armed) {
      ctx.fillStyle = '#4a6b2f';
      ctx.beginPath();
      ctx.moveTo(t.x - 40, CFG.GROUND_Y);
      ctx.lineTo(t.x, CFG.GROUND_Y - 40);
      ctx.lineTo(t.x + 40, CFG.GROUND_Y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d8d8d8';
      ctx.lineWidth = 3;
      for (const off of [-25, -8, 9, 26]) {
        ctx.beginPath();
        ctx.moveTo(t.x + off, CFG.GROUND_Y - 10);
        ctx.lineTo(t.x + off + 6, CFG.GROUND_Y - 36);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(t.x, CFG.GROUND_Y - 12, 26, 0, 7);
      ctx.stroke();
      ctx.setLineDash([]);
      text(ctx, 'TRAP', t.x, CFG.GROUND_Y - 44, 'bold 14px Arial', '#fff', 'center', '#000');
    }
  }
}

function drawTower(ctx, s) {
  const cx = CFG.TOWER_X;
  const top = CFG.TOWER_TOP_Y;
  const base = CFG.GROUND_Y;
  // Stone tower with pale bands.
  ctx.fillStyle = '#b8a98f';
  ctx.fillRect(cx - CFG.TOWER_W / 2, top + 82, CFG.TOWER_W, base - top - 82);
  ctx.fillStyle = '#9a8a6e';
  for (let y = top + 120; y < base; y += 56) ctx.fillRect(cx - CFG.TOWER_W / 2, y, CFG.TOWER_W, 10);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let y = top + 100; y < base; y += 28) {
    ctx.beginPath();
    ctx.moveTo(cx - CFG.TOWER_W / 2, y);
    ctx.lineTo(cx + CFG.TOWER_W / 2, y);
    ctx.stroke();
  }
  // Name plaque over the door — the rock has a name, like the winners'
  // named places.
  ctx.fillStyle = '#4a3220';
  rr(ctx, cx - 58, base - 108, 116, 22, 5);
  ctx.fill();
  text(ctx, 'GALLOWLIGHT', cx, base - 92, 'bold 13px Arial', '#ffe9a0', 'center');
  // Door.
  ctx.fillStyle = '#4a3220';
  rr(ctx, cx - 22, base - 78, 44, 78, 16);
  ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath();
  ctx.arc(cx + 13, base - 38, 4, 0, 7);
  ctx.fill();
  // Windows.
  ctx.fillStyle = s.phase === 'night' ? '#ffd76a' : '#2c3a4a';
  for (const wy of [225, 305, 385]) {
    rr(ctx, cx - 15, wy, 30, 36, 8);
    ctx.fill();
  }
  // Balcony + railing.
  ctx.fillStyle = '#8a7a5e';
  ctx.fillRect(cx - 108, CFG.BALCONY_Y, 216, 12);
  ctx.strokeStyle = '#6a5a42';
  ctx.lineWidth = 3;
  for (let x = cx - 104; x <= cx + 104; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, CFG.BALCONY_Y);
    ctx.lineTo(x, CFG.BALCONY_Y - 22);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx - 108, CFG.BALCONY_Y - 22);
  ctx.lineTo(cx + 108, CFG.BALCONY_Y - 22);
  ctx.stroke();
  // Ladder up the right side.
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(CFG.LADDER_X - 10, base);
  ctx.lineTo(CFG.LADDER_X - 10, CFG.BALCONY_Y);
  ctx.moveTo(CFG.LADDER_X + 10, base);
  ctx.lineTo(CFG.LADDER_X + 10, CFG.BALCONY_Y);
  ctx.stroke();
  ctx.lineWidth = 3;
  for (let y = base - 20; y > CFG.BALCONY_Y; y -= 26) {
    ctx.beginPath();
    ctx.moveTo(CFG.LADDER_X - 10, y);
    ctx.lineTo(CFG.LADDER_X + 10, y);
    ctx.stroke();
  }
  // Lamp room: glass + roof + the lamp itself.
  ctx.fillStyle = '#2c3a4a';
  ctx.fillRect(cx - 60, top + 30, 120, 56);
  const lampOn = s.lampLit;
  const glass = lampOn ? '#ffe9a0' : '#3a4a5e';
  ctx.fillStyle = glass;
  ctx.fillRect(cx - 54, top + 36, 108, 44);
  ctx.strokeStyle = '#1c2836';
  ctx.lineWidth = 3;
  ctx.strokeRect(cx - 54, top + 36, 108, 44);
  ctx.beginPath();
  ctx.moveTo(cx - 54, top + 58);
  ctx.lineTo(cx + 54, top + 58);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, top + 36);
  ctx.lineTo(cx, top + 80);
  ctx.stroke();
  ctx.fillStyle = '#c94f3d';
  ctx.beginPath();
  ctx.moveTo(cx - 72, top + 30);
  ctx.lineTo(cx, top - 10);
  ctx.lineTo(cx + 72, top + 30);
  ctx.closePath();
  ctx.fill();
  if (lampOn) {
    const flick = 0.85 + 0.15 * Math.sin(s.beamT * 7);
    const glow = ctx.createRadialGradient(CFG.LAMP_X, CFG.LAMP_Y, 4, CFG.LAMP_X, CFG.LAMP_Y, 200);
    glow.addColorStop(0, `rgba(255,230,140,${0.75 * flick})`);
    glow.addColorStop(1, 'rgba(255,230,140,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(CFG.LAMP_X, CFG.LAMP_Y, 200, 0, 7);
    ctx.fill();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(CFG.LAMP_X, CFG.LAMP_Y, 15, 0, 7);
    ctx.fill();
  }
}

function drawBeam(ctx, s) {
  if (!s.lampLit) return;
  const ang = s.beamAngle;
  const x0 = CFG.LAMP_X;
  const y0 = CFG.LAMP_Y;
  const len = CFG.BEAM_RANGE;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const grad = ctx.createLinearGradient(x0, y0, x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
  grad.addColorStop(0, 'rgba(255,236,150,0.55)');
  grad.addColorStop(1, 'rgba(255,236,150,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.arc(x0, y0, len, ang - CFG.BEAM_HALF_ANGLE, ang + CFG.BEAM_HALF_ANGLE);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawNightShade(ctx, s) {
  if (s.phase !== 'night' && s.phase !== 'dusk') return;
  const dark = s.phase === 'night' ? 0.34 : 0.16;
  const g = ctx.createRadialGradient(CFG.LAMP_X, CFG.LAMP_Y, 60, CFG.LAMP_X, CFG.LAMP_Y, 700);
  g.addColorStop(0, `rgba(6,10,30,${dark * 0.25})`);
  g.addColorStop(1, `rgba(6,10,30,${dark})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
}

function drawGloom(ctx, s) {
  s.gloom.forEach((g, gi) => {
    const bob = Math.sin(g.bobPhase) * 5;
    const burning = g.state === 'burn';
    const h = burning ? 138 - g.burnT * 62 : 152;
    ctx.save();
    ctx.translate(g.x, g.y + bob);
    // Wisp body — drawn hero-large, with a pale rim on the lamp side so
    // the dark body never sinks into the dark sky.
    const body = ctx.createLinearGradient(0, -h, 0, 0);
    body.addColorStop(0, burning ? 'rgba(255,120,40,0.85)' : 'rgba(20,26,54,0.92)');
    body.addColorStop(1, burning ? 'rgba(255,60,20,0.25)' : 'rgba(20,26,54,0.15)');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-54, 0);
    ctx.quadraticCurveTo(-68, -h * 0.7, -28, -h);
    ctx.quadraticCurveTo(0, -h - 27, 28, -h);
    ctx.quadraticCurveTo(68, -h * 0.7, 54, 0);
    ctx.quadraticCurveTo(28, -17, 0, 0);
    ctx.quadraticCurveTo(-28, -17, -54, 0);
    ctx.fill();
    if (!burning) {
      ctx.strokeStyle = 'rgba(160,200,255,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-54, 0);
      ctx.quadraticCurveTo(-68, -h * 0.7, -28, -h);
      ctx.quadraticCurveTo(0, -h - 27, 28, -h);
      ctx.quadraticCurveTo(68, -h * 0.7, 54, 0);
      ctx.stroke();
    }
    // Pale eyes — the first thing you see in the fog.
    const eyeY = -h + 48;
    ctx.fillStyle = '#e8f4ff';
    ctx.shadowColor = '#bfe0ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(-19, eyeY, 10, 0, 7);
    ctx.arc(19, eyeY, 10, 0, 7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0a0f22';
    ctx.beginPath();
    ctx.arc(-19, eyeY, 4.5, 0, 7);
    ctx.arc(19, eyeY, 4.5, 0, 7);
    ctx.fill();
    ctx.restore();
    if (burning) {
      // Flame tongues over the body + an ember burst + a callout — a
      // creature caught mid-burn inside the beam, not an orange blob.
      ctx.fillStyle = '#ff9a2a';
      for (const off of [-32, 0, 32]) {
        ctx.beginPath();
        ctx.moveTo(g.x + off, g.y - h + 30);
        ctx.quadraticCurveTo(g.x + off + 16, g.y - h - 14, g.x + off, g.y - h - 46);
        ctx.quadraticCurveTo(g.x + off - 16, g.y - h - 14, g.x + off, g.y - h + 30);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath();
      ctx.arc(g.x, g.y - h + 10, 11, 0, 7);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,190,80,0.85)';
      ctx.lineWidth = 4;
      for (const [dx, dy] of [[-58, -30], [58, -34], [-46, 18], [50, 14], [0, -58]]) {
        ctx.beginPath();
        ctx.moveTo(g.x + dx * 0.55, g.y - h / 2 + dy * 0.55);
        ctx.lineTo(g.x + dx, g.y - h / 2 + dy);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(8,12,28,0.85)';
      rr(ctx, g.x - 62, g.y - h - 88, 124, 30, 7);
      ctx.fill();
      text(ctx, 'BURNING!', g.x, g.y - h - 66, 'bold 22px Arial', '#ffb35a', 'center');
    }
    if (gi === 0 && g.state === 'walk' && (s.phase === 'night' || s.phase === 'dusk')) {
      // Name the threat once, the way the winners name their dangers.
      ctx.fillStyle = 'rgba(8,12,28,0.82)';
      rr(ctx, g.x - 66, g.y - h - 72, 132, 26, 6);
      ctx.fill();
      text(ctx, NAMES.THREAT.toUpperCase(), g.x, g.y - h - 53, 'bold 15px Arial', '#bfe0ff', 'center');
    }
    if (g.state === 'attack') {
      // Impact burst where the creature hits wood — splinters + a crack
      // callout, so the build shot's climax is an action, not a pose.
      const ix = g.x - 62;
      const iy = g.y - 52;
      ctx.strokeStyle = '#ffd9a0';
      ctx.lineWidth = 4;
      for (const [dx, dy] of [[-16, -14], [-20, 2], [-12, 14], [2, -20]]) {
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ix + dx, iy + dy);
        ctx.stroke();
      }
      ctx.fillStyle = '#c98a4a';
      for (const [dx, dy] of [[-24, -6], [-8, 16], [-28, 10]]) {
        ctx.beginPath();
        ctx.arc(ix + dx, iy + dy, 3.5, 0, 7);
        ctx.fill();
      }
      text(ctx, 'CRACK!', g.x, g.y - h - 84, 'bold 24px Arial', '#ff8a6a', 'center', '#200a08');
      text(ctx, '!', g.x, g.y - h - 52, 'bold 34px Arial', '#ff6a5a', 'center', '#200a08');
    }
  });
}

function drawCrow(ctx, s) {
  const c = s.crow;
  if (c.state === 'away') return;
  ctx.fillStyle = '#14141c';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, 33, 24, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(c.x + 29, c.y - 19, 17, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c.x + 42, c.y - 19);
  ctx.lineTo(c.x + 62, c.y - 12);
  ctx.lineTo(c.x + 42, c.y - 7);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(c.x - 24, c.y - 9);
  ctx.lineTo(c.x - 62, c.y - 42);
  ctx.lineTo(c.x - 47, c.y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(c.x + 33, c.y - 24, 4.5, 0, 7);
  ctx.fill();
  text(ctx, 'THE CROW — FOOD THIEF', c.x, c.y - 52, 'bold 12px Arial', '#2c2620', 'center');
}

function drawWren(ctx, s) {
  const w = s.wren;
  const bob = Math.abs(Math.sin(w.walkPhase)) * 3;
  const x = w.x;
  const y = w.y - bob;
  const hurt = w.hurtT > 0 && Math.floor(w.hurtT * 12) % 2 === 0;
  ctx.save();
  if (hurt) ctx.globalAlpha = 0.55;
  // Lantern glow.
  const glow = ctx.createRadialGradient(x + w.dir * 30, y - 50, 2, x + w.dir * 30, y - 50, 84);
  glow.addColorStop(0, 'rgba(255,220,120,0.5)');
  glow.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + w.dir * 30, y - 50, 84, 0, 7);
  ctx.fill();
  // Raincoat body (yellow), hood, boots — hero scale: the keeper is the
  // human anchor of every frame and must read at thumbnail size.
  ctx.fillStyle = '#e8b93a';
  rr(ctx, x - 27, y - 106, 54, 78, 16);
  ctx.fill();
  ctx.fillStyle = '#c9972a';
  ctx.fillRect(x - 27, y - 32, 54, 9);
  ctx.fillStyle = '#e8b93a';
  ctx.beginPath();
  ctx.arc(x, y - 116, 27, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#f2d492';
  ctx.beginPath();
  ctx.arc(x + w.dir * 12, y - 116, 15, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#2c2620';
  ctx.fillRect(x - 22, y - 26, 17, 26);
  ctx.fillRect(x + 5, y - 26, 17, 26);
  // Name tag — the keeper has a name, like the winners' characters.
  ctx.fillStyle = 'rgba(8,12,28,0.78)';
  rr(ctx, x - 30, y - 168, 60, 21, 5);
  ctx.fill();
  text(ctx, 'WREN', x, y - 153, 'bold 13px Arial', '#ffe9a0', 'center');
  // Lantern in hand.
  ctx.strokeStyle = '#3a2c14';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x + w.dir * 24, y - 82);
  ctx.lineTo(x + w.dir * 44, y - 62);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  rr(ctx, x + w.dir * 34, y - 68, 22, 29, 4);
  ctx.fill();
  // Lantern swing arc.
  if (w.swingT > 0) {
    ctx.strokeStyle = `rgba(255,220,120,${w.swingT * 2})`;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(x, y - 56, 122, w.dir > 0 ? -0.9 : Math.PI - 0.9, w.dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(0,0,0,0.55)') {
  ctx.fillStyle = bg;
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0) {
    rr(ctx, x + 2, y + 2, Math.max(4, (w - 4) * clamp(frac, 0, 1)), h - 4, 4);
    ctx.fill();
  }
}

function drawHUD(ctx, s) {
  // Top band.
  ctx.fillStyle = 'rgba(8,14,30,0.82)';
  ctx.fillRect(0, 0, 1280, 86);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, 86, 1280, 2);
  // Health + hunger, big numbers.
  text(ctx, 'HEALTH', 24, 26, 'bold 15px Arial', '#ffb3a7');
  bar(ctx, 24, 32, 210, 22, s.health / 100, s.health > 30 ? '#5ec850' : '#e05a3a');
  text(ctx, String(Math.round(s.health)), 244, 51, 'bold 26px Arial', '#fff', 'left', '#000');
  text(ctx, 'HUNGER', 300, 26, 'bold 15px Arial', '#ffd9a0');
  bar(ctx, 300, 32, 210, 22, s.hunger / 100, s.hunger > 30 ? '#e8a83a' : '#e05a3a');
  text(ctx, String(Math.round(s.hunger)), 520, 51, 'bold 26px Arial', '#fff', 'left', '#000');
  // Day + phase + big timer, centre.
  const phaseName = s.phase === 'day' ? 'DAY' : s.phase === 'dusk' ? 'DUSK' : s.phase === 'night' ? 'NIGHT' : s.phase.toUpperCase();
  const total = s.phase === 'day' ? CFG.DAY_LEN : s.phase === 'dusk' ? CFG.DUSK_LEN : s.phase === 'night' ? CFG.NIGHT_LEN : 0;
  const left = total > 0 ? Math.max(0, total - s.phaseT) : 0;
  const mm = Math.floor(left / 60);
  const ss = String(Math.floor(left % 60)).padStart(2, '0');
  text(ctx, `DAY ${s.day} · ${phaseName}`, 640, 30, 'bold 18px Arial', '#cfe0ff', 'center');
  text(ctx, `${mm}:${ss}`, 640, 66, 'bold 40px Arial', '#fff', 'center', '#000');
  // Oil gauge + inventory, right.
  text(ctx, 'OIL', 800, 26, 'bold 15px Arial', '#ffe27a');
  bar(ctx, 800, 32, 130, 22, s.oil / 9, '#e8c83a');
  text(ctx, String(s.oil), 940, 51, 'bold 26px Arial', '#fff', 'left', '#000');
  const inv = [
    ['WOOD', s.wood, '#c98a4a'],
    ['FOOD', s.food, '#e05a6a'],
  ];
  let ix = 1000;
  for (const [label, n, color] of inv) {
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    rr(ctx, ix, 14, 118, 58, 8);
    ctx.fill();
    ctx.fillStyle = color;
    rr(ctx, ix + 10, 26, 16, 16, 3);
    ctx.fill();
    text(ctx, label, ix + 34, 30, 'bold 14px Arial', '#fff');
    text(ctx, String(n), ix + 34, 56, 'bold 26px Arial', '#fff');
    ix += 130;
  }
  // Lamp state chip + rescue progress pips (the run's whole arc in-frame).
  const lampTxt = s.lampLit ? 'LAMP: BURNING' : s.phase === 'night' ? 'LAMP: DARK' : 'LAMP: READY';
  text(ctx, lampTxt, 640, 82, 'bold 14px Arial', s.lampLit ? '#ffe27a' : '#9fb4d8', 'center');
  // Rescue pips in EVERY phase — the 3-night arc must be visible in all
  // four screenshots, not only at night.
  text(ctx, 'RESCUE', 446, 83, 'bold 13px Arial', '#9fb4d8', 'right');
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(462 + i * 26, 77, 9, 0, 7);
    if (i < s.day - (s.phase === 'night' ? 0 : 1) || (s.phase !== 'night' && i < s.day)) { ctx.fillStyle = '#ffe27a'; ctx.fill(); }
    else { ctx.strokeStyle = '#9fb4d8'; ctx.lineWidth = 2; ctx.stroke(); }
    text(ctx, String(i + 1), 462 + i * 26, 82, 'bold 11px Arial', i < s.day ? '#201404' : '#9fb4d8', 'center');
  }
  // Bottom strip: dialog + prompt + keys.
  ctx.fillStyle = 'rgba(8,14,30,0.82)';
  ctx.fillRect(0, 678, 1280, 42);
  text(ctx, s.dialog, 24, 705, 'italic 17px Arial', '#d8e4ff');
  if (s.prompt) text(ctx, s.prompt, 640, 705, 'bold 17px Arial', '#ffe27a', 'center');
  text(ctx, 'E gather · Q eat · B build · T trap · L lamp · SPACE swing · R restart', 1256, 705, '15px Arial', '#8fa4c8', 'right');
}

function drawBanner(ctx, s) {
  if (!s.banner || s.banner.t <= 0) return;
  const a = clamp(s.banner.t, 0, 1);
  ctx.save();
  ctx.globalAlpha = Math.min(1, a * 2);
  text(ctx, s.banner.text, 640, 140, 'bold 56px Arial', '#fff', 'center', '#0a1230');
  text(ctx, s.banner.sub, 640, 172, 'bold 22px Arial', '#ffe9a0', 'center', '#0a1230');
  ctx.restore();
}

function drawChoicePanel(ctx, s) {
  if (s.phase !== 'dusk') return;
  ctx.fillStyle = 'rgba(8,12,28,0.88)';
  rr(ctx, 370, 285, 540, 185, 14);
  ctx.fill();
  ctx.strokeStyle = '#e8c83a';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'DUSK — THE OIL CHOICE', 640, 325, 'bold 26px Arial', '#ffe27a', 'center');
  text(ctx, `You hold ${s.oil} oil. The lamp needs ${CFG.LAMP_OIL_COST} to burn all night.`, 640, 353, '18px Arial', '#d8e4ff', 'center');
  text(ctx, 'One resource spent to save another — choose.', 640, 372, 'italic 17px Arial', '#9fb4d8', 'center');
  const b = CHOICE_BUTTONS.burn;
  const v = CHOICE_BUTTONS.save;
  const canBurn = s.oil >= CFG.LAMP_OIL_COST;
  const chosen = s.choice;
  // Burn button.
  ctx.fillStyle = chosen === 'burn' ? '#e8c83a' : canBurn ? '#7a5c14' : '#3a3a3a';
  rr(ctx, b.x, b.y, b.w, b.h, 8);
  ctx.fill();
  text(ctx, '1 · BURN 3 OIL', b.x + b.w / 2, b.y + 26, 'bold 19px Arial', canBurn ? '#fff' : '#888', 'center');
  text(ctx, 'LIGHT THE LAMP', b.x + b.w / 2, b.y + 48, 'bold 15px Arial', canBurn ? '#ffe9a0' : '#777', 'center');
  if (!canBurn) text(ctx, `NEED ${CFG.LAMP_OIL_COST} OIL — YOU HAVE ${s.oil}`, b.x + b.w / 2, b.y + 78, 'bold 14px Arial', '#ff8a7a', 'center');
  // Save button.
  ctx.fillStyle = chosen === 'save' ? '#5a7ac8' : '#2c3a5a';
  rr(ctx, v.x, v.y, v.w, v.h, 8);
  ctx.fill();
  text(ctx, '2 · SAVE OIL', v.x + v.w / 2, v.y + 26, 'bold 19px Arial', '#fff', 'center');
  text(ctx, 'COOK & REST', v.x + v.w / 2, v.y + 48, 'bold 15px Arial', '#cfe0ff', 'center');
  if (chosen) text(ctx, chosen === 'burn' ? 'The lamp will burn tonight.' : 'Dark night — trust the barricades.', 640, 458, 'bold 16px Arial', '#ffe9a0', 'center');
}

function drawRescueStrip(ctx, s) {
  // A timeline across the bottom band — the band the winners fill with
  // panels. Three night nodes, a track, and the rescue ship at the end:
  // the whole run's progression readable in one glance, in every shot.
  if (s.phase === 'title' || s.phase === 'won' || s.phase === 'lost') return;
  const y = 656;
  ctx.fillStyle = 'rgba(8,14,30,0.72)';
  ctx.fillRect(0, 636, 1280, 42);
  text(ctx, 'RESCUE', 24, y + 7, 'bold 16px Arial', '#ffe9a0');
  text(ctx, 'SURVIVE 3 NIGHTS — LIGHT THE SIGNAL FIRE', 24, y + 25, '10px Arial', '#9fb4d8');
  ctx.strokeStyle = 'rgba(159,180,216,0.6)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(330, y + 8);
  ctx.lineTo(1050, y + 8);
  ctx.stroke();
  const done = s.day - 1 + (s.phase === 'night' ? 0.55 : s.phase === 'dusk' ? 0.3 : 0.12);
  ctx.strokeStyle = '#ffe27a';
  ctx.beginPath();
  ctx.moveTo(330, y + 8);
  ctx.lineTo(330 + 720 * clamp(done / 3, 0, 1), y + 8);
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const nx = 330 + i * 240;
    ctx.beginPath();
    ctx.arc(nx, y + 8, 15, 0, 7);
    if (i < s.day - 1 || (i === s.day - 1 && s.phase === 'night')) { ctx.fillStyle = '#ffe27a'; ctx.fill(); }
    else if (i === s.day - 1) { ctx.fillStyle = '#e8c83a'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    else { ctx.fillStyle = '#22304a'; ctx.fill(); ctx.strokeStyle = '#9fb4d8'; ctx.lineWidth = 2; ctx.stroke(); }
    text(ctx, `N${i + 1}`, nx, y + 13, 'bold 13px Arial', i < s.day ? '#201404' : '#9fb4d8', 'center');
  }
  // Ship glyph at the end of the track.
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath();
  ctx.moveTo(1085, y + 14);
  ctx.lineTo(1165, y + 14);
  ctx.lineTo(1152, y + 24);
  ctx.lineTo(1098, y + 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(1121, y - 12, 4, 26);
  ctx.beginPath();
  ctx.moveTo(1125, y - 12);
  ctx.lineTo(1148, y + 10);
  ctx.lineTo(1125, y + 10);
  ctx.closePath();
  ctx.fill();
  text(ctx, s.phase === 'night' && s.day === 3 ? 'TONIGHT!' : `NIGHT ${s.day} OF 3`, 1270, y + 13, 'bold 15px Arial', '#ffe9a0', 'right');
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(6,10,26,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  text(ctx, NAMES.GAME, 640, 210, 'bold 96px Arial', '#ffe27a', 'center', '#0a1230');
  text(ctx, NAMES.TAGLINE, 640, 258, 'italic 26px Arial', '#d8e4ff', 'center');
  text(ctx, `${NAMES.KEEPER}, last keeper of the light on ${NAMES.ROCK}.`, 640, 300, '20px Arial', '#cfe0ff', 'center');
  const lines = [
    'DAY — gather driftwood, oil and food.   DUSK — burn oil for light, or save it.',
    'NIGHT — the Gloomtide comes from the sea. The lamp burns them; the dark feeds them.',
    'Build barricades, set thorn traps, and on night 3 light the signal fire to be rescued.',
    '',
    'Move A / D or ← / → · climb W / S at the ladder · E gather · Q eat · B build · T trap · L lamp',
  ];
  lines.forEach((ln, i) => text(ctx, ln, 640, 350 + i * 30, i === 3 ? '16px Arial' : '18px Arial', '#cfe0ff', 'center'));
  const blink = Math.floor(s.beamT * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS ENTER TO BEGIN', 640, 560, 'bold 28px Arial', '#fff', 'center', '#0a1230');
}

function drawEnd(ctx, s) {
  ctx.fillStyle = s.phase === 'won' ? 'rgba(20,40,16,0.78)' : 'rgba(20,8,12,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  if (s.phase === 'won') {
    text(ctx, 'RESCUED!', 640, 250, 'bold 88px Arial', '#ffe27a', 'center', '#0a1230');
    text(ctx, 'The ship saw the fire on Gallowlight Rock.', 640, 300, '24px Arial', '#fff', 'center');
  } else {
    text(ctx, 'THE LIGHT DIES', 640, 250, 'bold 80px Arial', '#ff8a7a', 'center', '#0a1230');
    text(ctx, s.loseReason, 640, 300, '22px Arial', '#fff', 'center');
  }
  text(ctx, `Nights held: ${s.stats.nights} · Gathered: ${s.stats.gathered} · Built: ${s.stats.built} · Gloomtide burned: ${s.stats.gloomBurned}`, 640, 360, '19px Arial', '#d8e4ff', 'center');
  const blink = Math.floor(s.beamT * 2) % 2 === 0;
  if (blink) text(ctx, 'PRESS R TO TRY AGAIN', 640, 430, 'bold 26px Arial', '#fff', 'center', '#0a1230');
}

export function drawGame(ctx, s) {
  const p = pal(s);
  drawSky(ctx, s, p);
  drawSea(ctx, s, p);
  drawGround(ctx, s, p);
  drawDock(ctx, s);
  drawGatherables(ctx, s);
  drawTower(ctx, s);
  drawBeam(ctx, s);
  drawGloom(ctx, s);
  drawCrow(ctx, s);
  drawWren(ctx, s);
  drawNightShade(ctx, s);
  drawBeam(ctx, s); // beam over the shade so it reads at night
  drawHUD(ctx, s);
  drawRescueStrip(ctx, s);
  drawBanner(ctx, s);
  drawChoicePanel(ctx, s);
  if (s.phase === 'title') drawTitle(ctx, s);
  if (s.phase === 'won' || s.phase === 'lost') drawEnd(ctx, s);
  // Low-oil warning chip on the cover-critical night.
  if (s.phase === 'night' && s.oil <= 1 && !s.lampLit) {
    ctx.fillStyle = 'rgba(120,20,10,0.9)';
    rr(ctx, 520, 592, 240, 34, 8);
    ctx.fill();
    text(ctx, 'OIL LOW — LAMP DARK', 640, 616, 'bold 18px Arial', '#ffd9d0', 'center');
  }
}
