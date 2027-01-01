import { getTileAtWorld, getTileCenter, isWorldBlocked } from "./world.js";
import {
  POWERUP_MAX_HELD,
  POWERUP_PICKUP_TILE_FRACTION,
  POWERUP_SLOW_MS,
  POWERUP_SHIELD_MS,
  POWERUP_SPAWN_MAX_MS,
  POWERUP_SPAWN_MIN_MS,
  POWERUP_SPEED_BOOST_MS,
  POWERUP_TYPE_PUSHBACK,
  POWERUP_TYPE_SHIELD,
  POWERUP_TYPE_SLOW,
  POWERUP_TYPE_SPEED,
} from "./constants.js";

const SPAWN_ATTEMPTS = 20;

const POWERUP_DEFINITIONS = {
  [POWERUP_TYPE_PUSHBACK]: { durationMs: 0 },
  [POWERUP_TYPE_SLOW]: { durationMs: POWERUP_SLOW_MS },
  [POWERUP_TYPE_SPEED]: { durationMs: POWERUP_SPEED_BOOST_MS },
  [POWERUP_TYPE_SHIELD]: { durationMs: POWERUP_SHIELD_MS },
};

const POWERUP_TYPE_IDS = Object.keys(POWERUP_DEFINITIONS);

function createShuffledPowerUpIds() {
  const shuffled = [...POWERUP_TYPE_IDS];
  let index = shuffled.length - 1;

  while (index > 0) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const value = shuffled[index];
    shuffled[index] = shuffled[swapIndex];
    shuffled[swapIndex] = value;
    index -= 1;
  }

  return shuffled;
}

function randomSpawnInterval() {
  return POWERUP_SPAWN_MIN_MS + Math.random() * (POWERUP_SPAWN_MAX_MS - POWERUP_SPAWN_MIN_MS);
}

function findVisibleOpenTile(model, centerX, centerY, viewportWidth, viewportHeight) {
  const halfWidth = viewportWidth / 2;
  const halfHeight = viewportHeight / 2;
  let attempt = 0;

  while (attempt < SPAWN_ATTEMPTS) {
    const x = centerX + (Math.random() * 2 - 1) * halfWidth;
    const y = centerY + (Math.random() * 2 - 1) * halfHeight;
    const center = getTileCenter(model, x, y);

    if (!isWorldBlocked(model, center.x, center.y)) {
      return center;
    }

    attempt += 1;
  }

  return null;
}

export function createPowerUpManager() {
  let groundPowerUp = null;
  let nextSpawnAt = 0;
  let spawnBag = [];
  const inventory = [];
  const activeEffects = new Map();

  function getNextPowerUpType() {
    if (spawnBag.length === 0) {
      spawnBag = createShuffledPowerUpIds();
    }

    return spawnBag.pop();
  }

  function start(now) {
    groundPowerUp = null;
    inventory.length = 0;
    activeEffects.clear();
    spawnBag = [];
    nextSpawnAt = now + randomSpawnInterval();
  }

  function clear() {
    groundPowerUp = null;
    inventory.length = 0;
    activeEffects.clear();
    spawnBag = [];
    nextSpawnAt = 0;
  }

  function addToInventory(type) {
    inventory.unshift(type);

    if (inventory.length > POWERUP_MAX_HELD) {
      inventory.pop();
    }
  }

  function pruneExpiredEffects(now) {
    for (const [type, effect] of activeEffects) {
      if (now >= effect.expiresAt) {
        activeEffects.delete(type);
      }
    }
  }

  function update(now, model, survivorWorldX, survivorWorldY, viewportWidth, viewportHeight) {
    pruneExpiredEffects(now);
    let inventoryChanged = false;

    if (now >= nextSpawnAt) {
      if (!groundPowerUp) {
        const spot = findVisibleOpenTile(model, model.cameraX, model.cameraY, viewportWidth, viewportHeight);

        if (spot) {
          groundPowerUp = { x: spot.x, y: spot.y, type: getNextPowerUpType() };
        }
      }

      nextSpawnAt = now + randomSpawnInterval();
    }

    if (groundPowerUp) {
      const tileX = Math.floor(groundPowerUp.x / model.tileSize);
      const tileY = Math.floor(groundPowerUp.y / model.tileSize);

      if (getTileAtWorld(model, tileX, tileY) === null) {
        groundPowerUp = null;
      }
    }

    if (groundPowerUp) {
      const pickupRadius = model.tileSize * POWERUP_PICKUP_TILE_FRACTION;
      const distance = Math.hypot(groundPowerUp.x - survivorWorldX, groundPowerUp.y - survivorWorldY);

      if (distance <= pickupRadius) {
        addToInventory(groundPowerUp.type);
        groundPowerUp = null;
        inventoryChanged = true;
      }
    }

    return inventoryChanged;
  }

  function activate(now) {
    if (inventory.length === 0) {
      return null;
    }

    const type = inventory.shift();
    const definition = POWERUP_DEFINITIONS[type];

    if (definition.durationMs > 0) {
      activeEffects.set(type, { expiresAt: now + definition.durationMs, totalMs: definition.durationMs });
    }

    return type;
  }

  function isEffectActive(type, now) {
    const effect = activeEffects.get(type);
    return Boolean(effect) && now < effect.expiresAt;
  }

  function getActiveEffects(now) {
    const result = [];

    for (const [type, effect] of activeEffects) {
      if (now >= effect.expiresAt) {
        continue;
      }

      result.push({ type, remainingFraction: (effect.expiresAt - now) / effect.totalMs });
    }

    return result;
  }

  function getGroundPowerUp() {
    return groundPowerUp;
  }

  function getInventoryTypes() {
    return [...inventory];
  }

  return {
    start,
    clear,
    update,
    activate,
    isEffectActive,
    getActiveEffects,
    getGroundPowerUp,
    getInventoryTypes,
  };
}
