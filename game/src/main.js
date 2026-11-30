// EMBERWATCH — main.js
// One job: boot the game, run the loop, and stage screenshots.
// Normal play: ?shot absent — full loop, keyboard + mouse.
// Screenshot mode: ?shot=cover|day|dusk|build&seed=1 — poses the game once
// and draws that exact frame; window.__shotReady tells the screenshot
// driver the frame is done. Deterministic: no update step runs in shot mode.
import { createGame, updateGame } from './state.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');

let game;
if (shotName) {
  game = stageShot(shotName);
} else {
  game = createGame(seed);
}
window.__game = game;

window.addEventListener('keydown', unlockAudio, { once: true });
window.addEventListener('mousedown', unlockAudio, { once: true });

if (shotName) {
  drawGame(ctx, game);
  // One more draw after fonts settle, then signal readiness.
  requestAnimationFrame(() => {
    drawGame(ctx, game);
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateGame(game, input, dt);
    input.endTick();
    drawGame(ctx, game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
