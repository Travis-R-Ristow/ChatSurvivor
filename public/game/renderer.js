import { ENTITY_SIZE_TILE_FRACTION } from "./constants.js";

const OPEN_SPACE_COLOR = [0.11, 0.13, 0.17];
const BLOCKED_SPACE_COLOR = [0.33, 0.38, 0.47];
const SURVIVOR_COLOR = [0.91, 0.28, 0.34];
const ZOMBIE_COLOR = [0.45, 0.82, 0.42];
const POWERUP_COLORS = {
  pushback: [0.98, 0.45, 0.10],
  slow: [0.23, 0.51, 0.96],
  speed: [0.92, 0.70, 0.05],
};
const POWERUP_DEFAULT_COLOR = [0.98, 0.70, 0.13];
const SELF_HIGHLIGHT_COLOR = [0.98, 0.98, 1.0];

function resolveEntityColor(entity) {
  if (entity.kind === "survivor") {
    return SURVIVOR_COLOR;
  }

  if (entity.kind === "powerup") {
    return POWERUP_COLORS[entity.powerupType] || POWERUP_DEFAULT_COLOR;
  }

  return ZOMBIE_COLOR;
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
    context.enable(context.SCISSOR_TEST);
    context.scissor(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
    context.clearColor(color[0], color[1], color[2], 1);
    context.clear(context.COLOR_BUFFER_BIT);
    context.disable(context.SCISSOR_TEST);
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
      context.clearColor(OPEN_SPACE_COLOR[0], OPEN_SPACE_COLOR[1], OPEN_SPACE_COLOR[2], 1);
      context.clear(context.COLOR_BUFFER_BIT);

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
                fillRect(x, height - y - tileSize, tileSize, tileSize, BLOCKED_SPACE_COLOR);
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
      }
    },
  };
}
