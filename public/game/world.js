import {
  CHUNK_DELETE_DELAY_MS,
  DEFAULT_CHUNK_GRID_SIZE,
  DEFAULT_CHUNK_SIZE,
  DEFAULT_TILE_SIZE,
  ENTITY_SIZE_TILE_FRACTION,
  KEEP_PADDING_CHUNKS,
  WALL_DENSITY_PERCENT,
  WORLD_SYNC_MIN_INTERVAL_MS,
} from "./constants.js";

export function getChunkKey(chunkX, chunkY) {
  return `${chunkX},${chunkY}`;
}

function createDeterministicValue(chunkX, chunkY, tileX, tileY) {
  const first = Math.imul(chunkX + 1013, 374761393);
  const second = Math.imul(chunkY + 1619, 668265263);
  const third = Math.imul(tileX + 41, 2246822519);
  const fourth = Math.imul(tileY + 53, 3266489917);
  const combined = first ^ second ^ third ^ fourth;
  return (combined >>> 0) % 100;
}

function createChunk(chunkX, chunkY, chunkGridSize) {
  const tiles = [];
  let tileY = 0;

  while (tileY < chunkGridSize) {
    let tileX = 0;

    while (tileX < chunkGridSize) {
      const value = createDeterministicValue(chunkX, chunkY, tileX, tileY);
      tiles.push(value < WALL_DENSITY_PERCENT ? 1 : 0);
      tileX += 1;
    }

    tileY += 1;
  }

  return {
    chunkX,
    chunkY,
    tiles,
    expiresAt: null,
  };
}

function getRequiredChunkCoordinates(centerX, centerY, viewportWidth, viewportHeight, chunkSize, paddingChunks) {
  const halfWidth = viewportWidth / 2;
  const halfHeight = viewportHeight / 2;
  const minChunkX = Math.floor((centerX - halfWidth) / chunkSize) - paddingChunks;
  const maxChunkX = Math.floor((centerX + halfWidth) / chunkSize) + paddingChunks;
  const minChunkY = Math.floor((centerY - halfHeight) / chunkSize) - paddingChunks;
  const maxChunkY = Math.floor((centerY + halfHeight) / chunkSize) + paddingChunks;
  const coordinates = [];
  let chunkY = minChunkY;

  while (chunkY <= maxChunkY) {
    let chunkX = minChunkX;

    while (chunkX <= maxChunkX) {
      coordinates.push({ chunkX, chunkY });
      chunkX += 1;
    }

    chunkY += 1;
  }

  return coordinates;
}

export function createWorldModel() {
  return {
    cameraX: 0,
    cameraY: 0,
    chunkSize: DEFAULT_CHUNK_SIZE,
    chunkGridSize: DEFAULT_CHUNK_GRID_SIZE,
    tileSize: DEFAULT_TILE_SIZE,
    ownedWorld: new Map(),
    pendingUpserts: new Map(),
    pendingRemovals: new Map(),
    lastSyncAt: 0,
  };
}

export function reconcileOwnedWorld(model, activeRole, viewportWidth, viewportHeight, now) {
  if (activeRole !== "survivor") {
    return 0;
  }

  const requiredCoordinates = getRequiredChunkCoordinates(
    model.cameraX,
    model.cameraY,
    viewportWidth,
    viewportHeight,
    model.chunkSize,
    KEEP_PADDING_CHUNKS,
  );
  const requiredChunkKeys = new Set();

  for (const coordinate of requiredCoordinates) {
    const key = getChunkKey(coordinate.chunkX, coordinate.chunkY);
    requiredChunkKeys.add(key);
    const existing = model.ownedWorld.get(key);

    if (!existing) {
      const chunk = createChunk(coordinate.chunkX, coordinate.chunkY, model.chunkGridSize);
      model.ownedWorld.set(key, chunk);
      model.pendingUpserts.set(key, chunk);
      continue;
    }

    if (existing.expiresAt !== null) {
      existing.expiresAt = null;
      model.pendingUpserts.set(key, existing);
    }
  }

  for (const [chunkKey, chunk] of model.ownedWorld) {
    if (requiredChunkKeys.has(chunkKey)) {
      continue;
    }

    if (chunk.expiresAt === null) {
      chunk.expiresAt = now + CHUNK_DELETE_DELAY_MS;
      model.pendingUpserts.set(chunkKey, chunk);
    }
  }

  let removedChunkCount = 0;

  for (const [chunkKey, chunk] of model.ownedWorld) {
    if (chunk.expiresAt === null || chunk.expiresAt > now) {
      continue;
    }

    model.ownedWorld.delete(chunkKey);
    model.pendingUpserts.delete(chunkKey);
    model.pendingRemovals.set(chunkKey, {
      chunkX: chunk.chunkX,
      chunkY: chunk.chunkY,
    });
    removedChunkCount += 1;
  }

  return removedChunkCount;
}

export function createWorldSyncPayload(model, activeRole, viewportWidth, viewportHeight, force, now) {
  if (activeRole !== "survivor") {
    return null;
  }

  if (!force && now - model.lastSyncAt < WORLD_SYNC_MIN_INTERVAL_MS) {
    return null;
  }

  const upsertChunks = [...model.pendingUpserts.values()];
  const removeChunks = [...model.pendingRemovals.values()];

  if (!force && upsertChunks.length === 0 && removeChunks.length === 0) {
    return null;
  }

  model.pendingUpserts = new Map();
  model.pendingRemovals = new Map();
  model.lastSyncAt = now;

  return {
    type: "syncWorldState",
    viewportWidth,
    viewportHeight,
    chunkSize: model.chunkSize,
    chunkGridSize: model.chunkGridSize,
    tileSize: model.tileSize,
    upsertChunks,
    removeChunks,
  };
}

export function resetWorldModel(model) {
  model.cameraX = 0;
  model.cameraY = 0;
  model.chunkSize = DEFAULT_CHUNK_SIZE;
  model.chunkGridSize = DEFAULT_CHUNK_GRID_SIZE;
  model.tileSize = DEFAULT_TILE_SIZE;
  model.ownedWorld.clear();
  model.pendingUpserts.clear();
  model.pendingRemovals.clear();
  model.lastSyncAt = 0;
}

export function applyWorldState(model, message) {
  model.chunkSize = message.chunkSize;
  model.chunkGridSize = message.chunkGridSize;
  model.tileSize = message.tileSize;

  for (const chunk of message.chunks) {
    model.ownedWorld.set(getChunkKey(chunk.chunkX, chunk.chunkY), chunk);
  }

  for (const chunk of message.removedChunks) {
    model.ownedWorld.delete(getChunkKey(chunk.chunkX, chunk.chunkY));
  }
}

export function getTileAtWorld(model, tileX, tileY) {
  const tilesPerChunk = model.chunkGridSize;
  const chunkX = Math.floor(tileX / tilesPerChunk);
  const chunkY = Math.floor(tileY / tilesPerChunk);
  const chunk = model.ownedWorld.get(getChunkKey(chunkX, chunkY));

  if (!chunk) {
    return null;
  }

  const localTileX = ((tileX % tilesPerChunk) + tilesPerChunk) % tilesPerChunk;
  const localTileY = ((tileY % tilesPerChunk) + tilesPerChunk) % tilesPerChunk;
  const tileIndex = localTileY * tilesPerChunk + localTileX;

  if (tileIndex < 0 || tileIndex >= chunk.tiles.length) {
    return null;
  }

  return chunk.tiles[tileIndex];
}

export function isWorldBlocked(model, worldX, worldY) {
  const tileX = Math.floor(worldX / model.tileSize);
  const tileY = Math.floor(worldY / model.tileSize);
  return getTileAtWorld(model, tileX, tileY) === 1;
}

export function getTileCenter(model, worldX, worldY) {
  const tileSize = model.tileSize;
  const tileX = Math.floor(worldX / tileSize);
  const tileY = Math.floor(worldY / tileSize);
  return {
    x: tileX * tileSize + tileSize / 2,
    y: tileY * tileSize + tileSize / 2,
  };
}

export function findOpenTileCenter(model, originX, originY, maxRadiusTiles) {
  const tileSize = model.tileSize;
  const originTileX = Math.floor(originX / tileSize);
  const originTileY = Math.floor(originY / tileSize);
  let radius = 0;

  while (radius <= maxRadiusTiles) {
    let offsetY = -radius;

    while (offsetY <= radius) {
      let offsetX = -radius;

      while (offsetX <= radius) {
        if (Math.max(Math.abs(offsetX), Math.abs(offsetY)) === radius) {
          const centerX = (originTileX + offsetX) * tileSize + tileSize / 2;
          const centerY = (originTileY + offsetY) * tileSize + tileSize / 2;

          if (!isWorldBlocked(model, centerX, centerY)) {
            return { x: centerX, y: centerY };
          }
        }

        offsetX += 1;
      }

      offsetY += 1;
    }

    radius += 1;
  }

  return getTileCenter(model, originX, originY);
}

export function stepMovement(model, worldX, worldY, directionX, directionY, speed, deltaSeconds) {
  const length = Math.hypot(directionX, directionY);

  if (length === 0) {
    return { x: worldX, y: worldY };
  }

  const normalizedX = directionX / length;
  const normalizedY = directionY / length;
  const deltaX = normalizedX * speed * deltaSeconds;
  const deltaY = normalizedY * speed * deltaSeconds;
  return moveWithCollision(model, worldX, worldY, deltaX, deltaY);
}

export function moveWithCollision(model, worldX, worldY, deltaX, deltaY) {
  const tileSize = model.tileSize;
  const radius = tileSize * ENTITY_SIZE_TILE_FRACTION * 0.5;
  const edgeInset = 0.01;
  let nextX = worldX;
  let nextY = worldY;

  if (deltaX !== 0) {
    const direction = Math.sign(deltaX);
    const targetX = worldX + deltaX;
    const leadingX = targetX + direction * radius;
    const topY = worldY - radius + edgeInset;
    const bottomY = worldY + radius - edgeInset;

    if (isWorldBlocked(model, leadingX, topY) || isWorldBlocked(model, leadingX, bottomY)) {
      const blockedTileX = Math.floor(leadingX / tileSize);

      if (direction > 0) {
        nextX = blockedTileX * tileSize - radius;
      } else {
        nextX = (blockedTileX + 1) * tileSize + radius;
      }
    } else {
      nextX = targetX;
    }
  }

  if (deltaY !== 0) {
    const direction = Math.sign(deltaY);
    const targetY = worldY + deltaY;
    const leadingY = targetY + direction * radius;
    const leftX = nextX - radius + edgeInset;
    const rightX = nextX + radius - edgeInset;

    if (isWorldBlocked(model, leftX, leadingY) || isWorldBlocked(model, rightX, leadingY)) {
      const blockedTileY = Math.floor(leadingY / tileSize);

      if (direction > 0) {
        nextY = blockedTileY * tileSize - radius;
      } else {
        nextY = (blockedTileY + 1) * tileSize + radius;
      }
    } else {
      nextY = targetY;
    }
  }

  return { x: nextX, y: nextY };
}
