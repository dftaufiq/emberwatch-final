// EMBERWATCH — input.js
// One job: keyboard + mouse state, nothing else. The game reads this, never
// the DOM events directly, so playtests can drive the same handlers.
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered, consumed by the game each tick
  const input = {
    keys,
    pressed,
    mouseX: 0,
    mouseY: 0,
    clicked: false, // edge-triggered click position, consumed each tick
    clickX: 0,
    clickY: 0,
    isDown(code) {
      return keys.has(code);
    },
    // True once for the tick after the key went down.
    wasPressed(code) {
      return pressed.has(code);
    },
    endTick() {
      pressed.clear();
      input.clicked = false;
    },
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = ((e.clientX - r.left) / r.width) * 1280;
    input.clickY = ((e.clientY - r.top) / r.height) * 720;
    input.clicked = true;
  });
  return input;
}
