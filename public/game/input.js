function normalizeMovement(x, y) {
  const length = Math.hypot(x, y);

  if (length === 0) {
    return { x: 0, y: 0 };
  }

  return { x: x / length, y: y / length };
}

export function createInputController() {
  const activeKeys = new Set();

  window.addEventListener("keydown", (event) => {
    activeKeys.add(event.code);
  });

  window.addEventListener("keyup", (event) => {
    activeKeys.delete(event.code);
  });

  function getDirectionAxis() {
    let x = 0;
    let y = 0;

    if (activeKeys.has("KeyA") || activeKeys.has("ArrowLeft")) {
      x -= 1;
    }

    if (activeKeys.has("KeyD") || activeKeys.has("ArrowRight")) {
      x += 1;
    }

    if (activeKeys.has("KeyW") || activeKeys.has("ArrowUp")) {
      y -= 1;
    }

    if (activeKeys.has("KeyS") || activeKeys.has("ArrowDown")) {
      y += 1;
    }

    return { x, y };
  }

  return {
    getDirectionAxis,
    getMovementAxis() {
      const direction = getDirectionAxis();
      return normalizeMovement(direction.x, direction.y);
    },
  };
}
