// Keyboard and mouse input. One job: turn raw events into a small,
// testable input state the match step reads each frame.
export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    confirmPressed: false,
    restartPressed: false,
    pointer: { x: 640, y: 360, down: false, clicked: false, clickX: 640, clickY: 360 },
  };

  function refresh() {
    input.up = keys.has('ArrowUp') || keys.has('KeyW');
    input.down = keys.has('ArrowDown') || keys.has('KeyS');
    input.left = keys.has('ArrowLeft') || keys.has('KeyA');
    input.right = keys.has('ArrowRight') || keys.has('KeyD');
    input.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  function edge(code) {
    if (code === 'Space') input.passPressed = true;
    if (code === 'KeyF' || code === 'KeyJ') input.shootPressed = true;
    if (code === 'Enter') input.confirmPressed = true;
    if (code === 'KeyR') input.restartPressed = true;
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) {
      keys.add(e.code);
      edge(e.code);
    }
    refresh();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    refresh();
  });

  function pointerPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }
  canvas.addEventListener('mousemove', (e) => {
    const p = pointerPos(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = pointerPos(e);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.down = true;
    input.pointer.clicked = true;
    input.pointer.clickX = p.x;
    input.pointer.clickY = p.y;
  });
  window.addEventListener('mouseup', () => {
    input.pointer.down = false;
  });
  return input;
}

// Edge flags are consumed once per step so a single press is one action.
export function consumeEdges(input) {
  const out = {
    pass: input.passPressed,
    shoot: input.shootPressed,
    confirm: input.confirmPressed,
    restart: input.restartPressed,
    click: input.pointer.clicked,
    clickX: input.pointer.clickX,
    clickY: input.pointer.clickY,
  };
  input.passPressed = false;
  input.shootPressed = false;
  input.confirmPressed = false;
  input.restartPressed = false;
  input.pointer.clicked = false;
  return out;
}
