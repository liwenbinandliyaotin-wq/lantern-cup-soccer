// Lantern Cup Soccer — keyboard and mouse input. The game reads a plain
// object each step: a move vector, edge-triggered shoot / start / restart
// flags, and the last click point on the pitch (for passing).

export function createInput() {
  return {
    keys: new Set(),
    move: { x: 0, y: 0 },
    shootPressed: false,
    startPressed: false,
    restartPressed: false,
    passTo: null,
    click: null,
  };
}

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

function recomputeMove(input) {
  let x = 0;
  let y = 0;
  for (const [key, vec] of Object.entries(MOVE_KEYS)) {
    if (input.keys.has(key)) {
      x += vec[0];
      y += vec[1];
    }
  }
  const mag = Math.hypot(x, y);
  input.move.x = mag > 0 ? x / mag : 0;
  input.move.y = mag > 0 ? y / mag : 0;
}

export function attachInput(input, canvas, toWorld) {
  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space') {
      if (!event.repeat) input.shootPressed = true;
      event.preventDefault();
    }
    if (event.code === 'Enter') {
      if (!event.repeat) input.startPressed = true;
    }
    if (event.code === 'KeyR') {
      if (!event.repeat) input.restartPressed = true;
    }
    if (MOVE_KEYS[event.code]) {
      input.keys.add(event.code);
      recomputeMove(input);
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (MOVE_KEYS[event.code]) {
      input.keys.delete(event.code);
      recomputeMove(input);
    }
  });
  canvas.addEventListener('pointerdown', (event) => {
    const worldPoint = toWorld(event.clientX, event.clientY);
    input.click = worldPoint;
    input.startPressed = true;
    // A click on the pitch is a pass toward that point.
    input.passTo = worldPoint;
  });
  // Losing the window clears held keys so the player never runs off.
  window.addEventListener('blur', () => {
    input.keys.clear();
    recomputeMove(input);
  });
}
