// input.js — keyboard and mouse, translated into pilot intent.
// One job: turn devices into { pitch, roll, throttleDelta } plus button events.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, active: false, wheel: 0 };

  addEventListener("keydown", e => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!keys.has(e.code)) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", e => keys.delete(e.code));
  canvas.addEventListener("mousemove", e => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = (e.clientY / innerHeight) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener("mouseleave", () => { mouse.active = false; });
  canvas.addEventListener("wheel", e => {
    e.preventDefault();
    mouse.wheel += e.deltaY < 0 ? 0.08 : -0.08;
  }, { passive: false });
  canvas.addEventListener("mousedown", () => pressed.add("MouseDrop"));

  const held = (...codes) => codes.some(c => keys.has(c));

  return {
    // Continuous controls. Mouse steers gently; keys always win when held.
    read() {
      let pitch = 0, roll = 0;
      if (held("ArrowUp")) pitch -= 1;        // push: nose down
      if (held("ArrowDown")) pitch += 1;      // pull: nose up
      if (held("ArrowLeft", "KeyA")) roll -= 1;
      if (held("ArrowRight", "KeyD")) roll += 1;
      if (pitch === 0 && mouse.active) pitch = clampAxis(-mouse.y) * 0.8;
      if (roll === 0 && mouse.active) roll = clampAxis(mouse.x) * 0.9;
      let throttleDelta = mouse.wheel * 4;
      mouse.wheel = 0;
      if (held("KeyW", "ShiftLeft", "ShiftRight")) throttleDelta += 0.55;
      if (held("KeyS", "ControlLeft", "ControlRight")) throttleDelta -= 0.55;
      return { pitch, roll, throttleDelta };
    },
    // One-shot buttons, consumed once.
    take(code) {
      if (pressed.has(code)) { pressed.delete(code); return true; }
      return false;
    },
    anyKey() { return keys.size > 0; },
  };
}

function clampAxis(v) {
  const dead = 0.12;
  if (Math.abs(v) < dead) return 0;
  return Math.max(-1, Math.min(1, (v - Math.sign(v) * dead) / (1 - dead)));
}
