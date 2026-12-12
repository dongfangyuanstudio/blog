// Cloudhopper Mail Run — keyboard and mouse input.
// Keyboard is the primary control; the mouse steers gently while held.

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { active: false, x: 0, y: 0, down: false };
  let anyKeyPressed = false;
  let lastKey = '';

  const onKeyDown = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      anyKeyPressed = true;
      lastKey = e.code;
    }
    keys.add(e.code);
  };
  const onKeyUp = (e) => keys.delete(e.code);
  const onBlur = () => keys.clear();

  const rectOf = () => canvas.getBoundingClientRect();
  const onMouseMove = (e) => {
    const r = rectOf();
    mouse.x = (e.clientX - r.left) / r.width - 0.5; // -0.5 .. 0.5, right positive
    mouse.y = (e.clientY - r.top) / r.height - 0.5; // -0.5 .. 0.5, down positive
    mouse.active = true;
  };
  const onMouseDown = (e) => {
    mouse.down = true;
    onMouseMove(e);
  };
  const onMouseUp = () => {
    mouse.down = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('mouseup', onMouseUp);

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    // -1..1 pitch stick: positive pulls the nose up.
    pitchAxis() {
      let v = 0;
      if (held('ArrowUp', 'KeyW')) v += 1;
      if (held('ArrowDown', 'KeyS')) v -= 1;
      if (mouse.down && mouse.active) v += -mouse.y * 1.6;
      return Math.max(-1, Math.min(1, v));
    },
    // -1..1 roll stick: positive banks right.
    rollAxis() {
      let v = 0;
      if (held('ArrowRight', 'KeyD')) v += 1;
      if (held('ArrowLeft', 'KeyA')) v -= 1;
      if (mouse.down && mouse.active) v += mouse.x * 1.8;
      return Math.max(-1, Math.min(1, v));
    },
    // -1..1 throttle nudge: Shift / = throttle up, Control / - throttle down.
    throttleAxis() {
      let v = 0;
      if (held('ShiftLeft', 'ShiftRight', 'Equal', 'NumpadAdd')) v += 1;
      if (held('ControlLeft', 'ControlRight', 'Minus', 'NumpadSubtract')) v -= 1;
      return v;
    },
    // True once when any fresh key press (or a click) happened since last check.
    consumeAction() {
      const pressed = anyKeyPressed || mouse.down;
      anyKeyPressed = false;
      return pressed;
    },
    lastKey() {
      return lastKey;
    },
    isDown(code) {
      return keys.has(code);
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
