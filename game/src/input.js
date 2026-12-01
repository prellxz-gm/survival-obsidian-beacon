// input.js — keyboard + mouse state. Handlers never throw: every key and
// click path is guarded, and the frame loop never depends on input.

export function createInput(canvas) {
  const input = {
    keys: {},
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    helpOpen: false, craftOpen: false,
    onKey: null, onClick: null, // set by main.js
  };
  window.addEventListener('keydown', (e) => {
    try {
      input.keys[e.code] = true;
      if (e.code === 'KeyH') input.helpOpen = !input.helpOpen;
      if (e.code === 'KeyC') input.craftOpen = !input.craftOpen;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (typeof input.onKey === 'function') input.onKey(e.code);
    } catch (err) { /* input must never break the loop */ }
  });
  window.addEventListener('keyup', (e) => { input.keys[e.code] = false; });
  canvas.addEventListener('mousedown', (e) => {
    try {
      const r = canvas.getBoundingClientRect();
      input.mouse.x = e.clientX - r.left;
      input.mouse.y = e.clientY - r.top;
      input.mouse.clicked = true;
      input.mouse.clickX = input.mouse.x;
      input.mouse.clickY = input.mouse.y;
      if (typeof input.onClick === 'function') input.onClick(input.mouse.x, input.mouse.y);
    } catch (err) { /* input must never break the loop */ }
  });
  window.addEventListener('blur', () => { input.keys = {}; });
  return input;
}
