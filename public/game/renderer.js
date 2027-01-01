import {
  ENTITY_SIZE_TILE_FRACTION,
  POWERUP_PUSHBACK_RADIUS,
  POWERUP_SHIELD_RADIUS,
  POWERUP_SLOW_RADIUS,
  PUSHBACK_COLOR,
  SHIELD_COLOR,
  SLOW_COLOR,
  SPEED_COLOR,
  SURVIVOR_COLOR,
  WORLD_OPEN_COLOR,
  WORLD_WALL_COLOR,
  ZOMBIE_COLOR,
} from "./constants.js";

const FLASH_COLOR = [0.98, 0.98, 1.0];
const SELF_HIGHLIGHT_COLOR = FLASH_COLOR;
const POWERUP_DEFAULT_COLOR = [0.98, 0.70, 0.13];

function hexToWebGlColor(value) {
  const red = Number.parseInt(value.slice(1, 3), 16) / 255;
  const green = Number.parseInt(value.slice(3, 5), 16) / 255;
  const blue = Number.parseInt(value.slice(5, 7), 16) / 255;
  return [red, green, blue];
}

function resolveEntityColor(entity) {
  if (entity.kind === "survivor") {
    const now = Date.now();
    const invulnerableUntil = entity.invulnerableUntil;
    const invulnerabilityWindowMs = entity.invulnerabilityWindowMs;

    if (
      isFiniteNumber(invulnerableUntil) &&
      isFiniteNumber(invulnerabilityWindowMs) &&
      invulnerableUntil > now &&
      invulnerabilityWindowMs > 0
    ) {
      const remainingMs = invulnerableUntil - now;
      const elapsedFraction = 1 - remainingMs / invulnerabilityWindowMs;
      const flashPeriodMs = 80 + Math.max(0, Math.min(1, elapsedFraction)) * 220;
      const flashOn = Math.floor(now / flashPeriodMs) % 2 === 0;
      return flashOn ? FLASH_COLOR : hexToWebGlColor(SURVIVOR_COLOR);
    }

    return hexToWebGlColor(SURVIVOR_COLOR);
  }

  if (entity.kind === "powerup") {
    const colorByType = {
      pushback: PUSHBACK_COLOR,
      slow: SLOW_COLOR,
      speed: SPEED_COLOR,
      shield: SHIELD_COLOR,
    };
    const color = colorByType[entity.powerupType];
    return color ? hexToWebGlColor(color) : POWERUP_DEFAULT_COLOR;
  }

  return hexToWebGlColor(ZOMBIE_COLOR);
}

function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function drawPolygonRing(fillRect, height, centerX, centerY, radius, sides, thickness, color) {
  if (radius <= 0 || sides < 3) {
    return;
  }

  const vertices = [];
  let index = 0;

  while (index < sides) {
    const angle = -Math.PI / 2 + (index / sides) * Math.PI * 2;
    vertices.push({
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
    });
    index += 1;
  }

  for (let edgeIndex = 0; edgeIndex < vertices.length; edgeIndex += 1) {
    const start = vertices[edgeIndex];
    const end = vertices[(edgeIndex + 1) % vertices.length];
    const deltaX = end.x - start.x;
    const deltaY = end.y - start.y;
    const edgeLength = Math.hypot(deltaX, deltaY);
    const stepLength = Math.max(2, thickness * 0.9);
    const steps = Math.max(1, Math.ceil(edgeLength / stepLength));
    let step = 0;

    while (step <= steps) {
      const progress = step / steps;
      const x = start.x + deltaX * progress;
      const y = start.y + deltaY * progress;
      fillRect(
        x - thickness / 2,
        height - y - thickness / 2,
        thickness,
        thickness,
        color,
      );
      step += 1;
    }
  }

}

function drawDirectionalDraftLines(fillRect, height, centerX, centerY, radius, tileSize, directionX, directionY, color) {
  if (
    !isFiniteNumber(centerX) ||
    !isFiniteNumber(centerY) ||
    !isFiniteNumber(radius) ||
    !isFiniteNumber(tileSize) ||
    !isFiniteNumber(directionX) ||
    !isFiniteNumber(directionY) ||
    radius <= 0 ||
    tileSize <= 0
  ) {
    return;
  }

  const directionLength = Math.hypot(directionX, directionY);

  if (directionLength <= 0.001) {
    return;
  }

  const normalizedX = directionX / directionLength;
  const normalizedY = directionY / directionLength;
  const backwardX = -normalizedX;
  const backwardY = -normalizedY;
  const perpendicularX = -backwardY;
  const perpendicularY = backwardX;
  const lineCount = 5;
  const thickness = Math.max(2, Math.floor(tileSize * 0.06));
  const lineLength = Math.max(6, Math.floor(tileSize * 0.22));
  const spread = Math.max(3, Math.floor(tileSize * 0.18));
  const anchorX = centerX + backwardX * radius;
  const anchorY = centerY + backwardY * radius;
  let index = -Math.floor(lineCount / 2);

  while (index <= Math.floor(lineCount / 2)) {
    const offsetX = perpendicularX * spread * index;
    const offsetY = perpendicularY * spread * index;
    const x = anchorX + offsetX;
    const y = anchorY + offsetY;
    const horizontal = Math.abs(backwardX) > Math.abs(backwardY);

    if (horizontal) {
      fillRect(
        x - lineLength / 2,
        height - y - thickness / 2,
        lineLength,
        thickness,
        color,
      );
    } else {
      fillRect(
        x - thickness / 2,
        height - y - lineLength / 2,
        thickness,
        lineLength,
        color,
      );
    }

    index += 1;
  }
}

export function createRenderer(canvas) {
  const context = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  });

  function resizeCanvas() {
    const devicePixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.floor(canvas.clientWidth * devicePixelRatio);
    const height = Math.floor(canvas.clientHeight * devicePixelRatio);

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
  }

  function renderFallback() {
    canvas.hidden = true;
  }

  function fillRect(x, y, width, height, color) {
    if (
      !isFiniteNumber(x) ||
      !isFiniteNumber(y) ||
      !isFiniteNumber(width) ||
      !isFiniteNumber(height) ||
      width <= 0 ||
      height <= 0
    ) {
      return;
    }

    context.scissor(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
    context.clearColor(color[0], color[1], color[2], 1);
    context.clear(context.COLOR_BUFFER_BIT);
  }

  return {
    hasContext() {
      return Boolean(context);
    },
    getCanvasWidth() {
      return canvas.width;
    },
    getCanvasHeight() {
      return canvas.height;
    },
    renderFallback,
    renderFrame({
      chunks,
      cameraX,
      cameraY,
      chunkSize,
      chunkGridSize,
      tileSize,
      entities,
    }) {
      if (!context) {
        renderFallback();
        return;
      }

      resizeCanvas();
      const width = canvas.width;
      const height = canvas.height;
      context.viewport(0, 0, width, height);
      context.disable(context.SCISSOR_TEST);
      const openSpaceColor = hexToWebGlColor(WORLD_OPEN_COLOR);
      const blockedSpaceColor = hexToWebGlColor(WORLD_WALL_COLOR);
      context.clearColor(openSpaceColor[0], openSpaceColor[1], openSpaceColor[2], 1);
      context.clear(context.COLOR_BUFFER_BIT);
      context.enable(context.SCISSOR_TEST);

      for (const chunk of chunks) {
        const chunkOriginX = chunk.chunkX * chunkSize - cameraX + width / 2;
        const chunkOriginY = chunk.chunkY * chunkSize - cameraY + height / 2;

        if (chunkOriginX + chunkSize <= 0 || chunkOriginX >= width) {
          continue;
        }

        if (chunkOriginY + chunkSize <= 0 || chunkOriginY >= height) {
          continue;
        }

        let index = 0;
        let tileY = 0;

        while (tileY < chunkGridSize) {
          let tileX = 0;

          while (tileX < chunkGridSize) {
            if (chunk.tiles[index] === 1) {
              const x = chunkOriginX + tileX * tileSize;
              const y = chunkOriginY + tileY * tileSize;
              const isOnScreen = x + tileSize > 0 && x < width && y + tileSize > 0 && y < height;

              if (isOnScreen) {
                fillRect(x, height - y - tileSize, tileSize, tileSize, blockedSpaceColor);
              }
            }

            index += 1;
            tileX += 1;
          }

          tileY += 1;
        }
      }

      const markerSize = Math.max(8, Math.floor(tileSize * ENTITY_SIZE_TILE_FRACTION));

      for (const entity of entities) {
        const screenX = entity.worldX - cameraX + width / 2;
        const screenY = entity.worldY - cameraY + height / 2;
        const color = resolveEntityColor(entity);

        if (entity.isSelf) {
          const highlightSize = markerSize + 6;
          fillRect(
            screenX - highlightSize / 2,
            height - screenY - highlightSize / 2,
            highlightSize,
            highlightSize,
            SELF_HIGHLIGHT_COLOR,
          );
        }

        fillRect(
          screenX - markerSize / 2,
          height - screenY - markerSize / 2,
          markerSize,
          markerSize,
          color,
        );

        if (entity.kind === "survivor" && entity.shieldActive === true) {
          const ringRadius = POWERUP_SHIELD_RADIUS;
          const thickness = Math.max(4, Math.floor(tileSize * 0.1));
          drawPolygonRing(
            fillRect,
            height,
            screenX,
            screenY,
            ringRadius,
            8,
            thickness,
            hexToWebGlColor(SHIELD_COLOR),
          );
        }

        if (entity.kind === "survivor" && entity.slowAuraActive === true) {
          const ringRadius = POWERUP_SLOW_RADIUS;
          const thickness = Math.max(3, Math.floor(tileSize * 0.08));
          drawPolygonRing(
            fillRect,
            height,
            screenX,
            screenY,
            ringRadius,
            40,
            thickness,
            hexToWebGlColor(SLOW_COLOR),
          );
        }

        if (entity.kind === "survivor" && entity.speedAuraActive === true) {
          const ringRadius = markerSize * 0.85 + tileSize * 0.35;
          drawDirectionalDraftLines(
            fillRect,
            height,
            screenX,
            screenY,
            ringRadius,
            tileSize,
            entity.speedDirectionX ?? 0,
            entity.speedDirectionY ?? 0,
            hexToWebGlColor(SPEED_COLOR),
          );
        }

        if (
          entity.kind === "survivor" &&
          typeof entity.pushbackPulseProgress === "number" &&
          entity.pushbackPulseProgress > 0
        ) {
          const ringRadius = Math.max(
            markerSize * 0.6,
            POWERUP_PUSHBACK_RADIUS * entity.pushbackPulseProgress,
          );
          const thickness = Math.max(3, Math.floor(tileSize * 0.08));
          drawPolygonRing(
            fillRect,
            height,
            screenX,
            screenY,
            ringRadius,
            40,
            thickness,
            hexToWebGlColor(PUSHBACK_COLOR),
          );
        }
      }

      context.disable(context.SCISSOR_TEST);
    },
  };
}
