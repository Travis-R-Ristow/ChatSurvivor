import {
  POWERUP_SLOW_RADIUS,
  ZOMBIE_MOVEMENT_SPEED,
  ZOMBIE_SLOW_MULTIPLIER,
  ZOMBIE_SPAWN_SCREEN_FRACTION_MAX,
  ZOMBIE_SPAWN_SCREEN_FRACTION_MIN,
} from "./constants.js";
import {
  getTileAtWorld,
  getTileCenter,
  isWorldBlocked,
  moveWithCollision,
  stepMovement,
} from "./world.js";

const SPAWN_ATTEMPTS = 12;
const PUSH_STEP_TILE_FRACTION = 0.5;
const RELOCATE_SPAWN_FRACTION_MIN = 0.3;
const RELOCATE_SPAWN_FRACTION_MAX = 0.45;

function randomSpawnDistance(viewportWidth, viewportHeight, minFraction, maxFraction) {
  const minDimension = Math.min(viewportWidth, viewportHeight);
  const fractionRange = maxFraction - minFraction;
  const fraction = minFraction + Math.random() * fractionRange;
  return minDimension * fraction;
}

function findOpenSpawn(
  model,
  survivorWorldX,
  survivorWorldY,
  viewportWidth,
  viewportHeight,
  minFraction,
  maxFraction,
) {
  let attempt = 0;

  while (attempt < SPAWN_ATTEMPTS) {
    const angle = Math.random() * Math.PI * 2;
    const distance = randomSpawnDistance(viewportWidth, viewportHeight, minFraction, maxFraction);
    const rawX = survivorWorldX + Math.cos(angle) * distance;
    const rawY = survivorWorldY + Math.sin(angle) * distance;
    const center = getTileCenter(model, rawX, rawY);

    if (!isWorldBlocked(model, center.x, center.y)) {
      return center;
    }

    attempt += 1;
  }

  const fallbackAngle = Math.random() * Math.PI * 2;
  const fallbackDistance = randomSpawnDistance(viewportWidth, viewportHeight, minFraction, maxFraction);
  return getTileCenter(
    model,
    survivorWorldX + Math.cos(fallbackAngle) * fallbackDistance,
    survivorWorldY + Math.sin(fallbackAngle) * fallbackDistance,
  );
}

export function createZombieManager() {
  const zombies = new Map();

  function spawn(zombieId, model, survivorWorldX, survivorWorldY, viewportWidth, viewportHeight) {
    if (zombies.has(zombieId)) {
      return;
    }

    const position = findOpenSpawn(
      model,
      survivorWorldX,
      survivorWorldY,
      viewportWidth,
      viewportHeight,
      ZOMBIE_SPAWN_SCREEN_FRACTION_MIN,
      ZOMBIE_SPAWN_SCREEN_FRACTION_MAX,
    );
    zombies.set(zombieId, {
      x: position.x,
      y: position.y,
      inputX: 0,
      inputY: 0,
      lastProcessedInputSequence: 0,
    });
  }

  function remove(zombieId) {
    zombies.delete(zombieId);
  }

  function setInput(zombieId, inputX, inputY, inputSequence) {
    const zombie = zombies.get(zombieId);

    if (!zombie) {
      return;
    }

    zombie.inputX = inputX;
    zombie.inputY = inputY;

    if (typeof inputSequence === "number" && Number.isInteger(inputSequence) && inputSequence > 0) {
      zombie.lastProcessedInputSequence = inputSequence;
    }
  }

  function isInLoadedWorld(model, worldX, worldY) {
    const tileX = Math.floor(worldX / model.tileSize);
    const tileY = Math.floor(worldY / model.tileSize);
    return getTileAtWorld(model, tileX, tileY) !== null;
  }

  function relocateOutsideLoadedWorld(model, survivorWorldX, survivorWorldY, viewportWidth, viewportHeight) {
    for (const zombie of zombies.values()) {
      if (isInLoadedWorld(model, zombie.x, zombie.y)) {
        continue;
      }

      const relocation = findOpenSpawn(
        model,
        survivorWorldX,
        survivorWorldY,
        viewportWidth,
        viewportHeight,
        RELOCATE_SPAWN_FRACTION_MIN,
        RELOCATE_SPAWN_FRACTION_MAX,
      );
      zombie.x = relocation.x;
      zombie.y = relocation.y;
      zombie.inputX = 0;
      zombie.inputY = 0;
    }
  }

  function integrate(model, deltaSeconds, survivorWorldX, survivorWorldY, slowActive) {
    for (const zombie of zombies.values()) {
      if (zombie.inputX === 0 && zombie.inputY === 0) {
        continue;
      }

      let speed = ZOMBIE_MOVEMENT_SPEED;

      if (slowActive) {
        const distanceToSurvivor = Math.hypot(zombie.x - survivorWorldX, zombie.y - survivorWorldY);

        if (distanceToSurvivor <= POWERUP_SLOW_RADIUS) {
          speed *= ZOMBIE_SLOW_MULTIPLIER;
        }
      }

      const moved = stepMovement(model, zombie.x, zombie.y, zombie.inputX, zombie.inputY, speed, deltaSeconds);
      zombie.x = moved.x;
      zombie.y = moved.y;
    }
  }

  function pushAwayFrom(model, originX, originY, radius, distance) {
    const stepSize = model.tileSize * PUSH_STEP_TILE_FRACTION;

    for (const zombie of zombies.values()) {
      const offsetX = zombie.x - originX;
      const offsetY = zombie.y - originY;
      const offsetDistance = Math.hypot(offsetX, offsetY);

      if (offsetDistance === 0 || offsetDistance > radius) {
        continue;
      }

      const directionX = offsetX / offsetDistance;
      const directionY = offsetY / offsetDistance;
      let remaining = distance;

      while (remaining > 0) {
        const stepDistance = Math.min(stepSize, remaining);
        const moved = moveWithCollision(model, zombie.x, zombie.y, directionX * stepDistance, directionY * stepDistance);

        if (moved.x === zombie.x && moved.y === zombie.y) {
          break;
        }

        zombie.x = moved.x;
        zombie.y = moved.y;
        remaining -= stepDistance;
      }
    }
  }

  function pushToRadiusFrom(model, originX, originY, radius, targetDistance) {
    const stepSize = model.tileSize * PUSH_STEP_TILE_FRACTION;

    for (const zombie of zombies.values()) {
      const offsetX = zombie.x - originX;
      const offsetY = zombie.y - originY;
      const offsetDistance = Math.hypot(offsetX, offsetY);

      if (offsetDistance === 0 || offsetDistance > radius) {
        continue;
      }

      const desiredDistance = Math.max(offsetDistance, targetDistance);
      let remaining = desiredDistance - offsetDistance;

      if (remaining <= 0) {
        continue;
      }

      const directionX = offsetX / offsetDistance;
      const directionY = offsetY / offsetDistance;

      while (remaining > 0) {
        const stepDistance = Math.min(stepSize, remaining);
        const moved = moveWithCollision(
          model,
          zombie.x,
          zombie.y,
          directionX * stepDistance,
          directionY * stepDistance,
        );

        if (moved.x === zombie.x && moved.y === zombie.y) {
          break;
        }

        zombie.x = moved.x;
        zombie.y = moved.y;
        remaining -= stepDistance;
      }
    }
  }

  function snapshot() {
    const entities = [];

    for (const [zombieId, zombie] of zombies) {
      entities.push({ id: zombieId, x: zombie.x, y: zombie.y });
    }

    return entities;
  }

  function snapshotWithProcessedInputs() {
    const entities = [];

    for (const [zombieId, zombie] of zombies) {
      entities.push({
        id: zombieId,
        x: zombie.x,
        y: zombie.y,
        lastProcessedInputSequence: zombie.lastProcessedInputSequence,
      });
    }

    return entities;
  }

  function hasZombies() {
    return zombies.size > 0;
  }

  function clear() {
    zombies.clear();
  }

  return {
    spawn,
    remove,
    setInput,
    integrate,
    relocateOutsideLoadedWorld,
    pushAwayFrom,
    pushToRadiusFrom,
    snapshot,
    snapshotWithProcessedInputs,
    hasZombies,
    clear,
  };
}
