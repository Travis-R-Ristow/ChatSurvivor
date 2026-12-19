import { REMOTE_SMOOTHING_RATE } from "./constants.js";

const SURVIVOR_KEY = "survivor";

export function createRemoteEntitySmoother() {
  const entities = new Map();

  function upsert(id, kind, targetX, targetY) {
    const existing = entities.get(id);

    if (!existing) {
      entities.set(id, { kind, targetX, targetY, renderX: targetX, renderY: targetY });
      return;
    }

    existing.kind = kind;
    existing.targetX = targetX;
    existing.targetY = targetY;
  }

  function setSurvivor(worldX, worldY) {
    upsert(SURVIVOR_KEY, "survivor", worldX, worldY);
  }

  function syncZombies(zombieEntities, excludedZombieId) {
    const presentIds = new Set();

    for (const zombie of zombieEntities) {
      if (zombie.id === excludedZombieId) {
        continue;
      }

      presentIds.add(zombie.id);
      upsert(zombie.id, "zombie", zombie.x, zombie.y);
    }

    for (const [id, entity] of entities) {
      if (entity.kind === "zombie" && !presentIds.has(id)) {
        entities.delete(id);
      }
    }
  }

  function advance(deltaSeconds) {
    const blend = 1 - Math.exp(-REMOTE_SMOOTHING_RATE * deltaSeconds);

    for (const entity of entities.values()) {
      entity.renderX += (entity.targetX - entity.renderX) * blend;
      entity.renderY += (entity.targetY - entity.renderY) * blend;
    }
  }

  function getRenderEntities() {
    const rendered = [];

    for (const entity of entities.values()) {
      rendered.push({ worldX: entity.renderX, worldY: entity.renderY, kind: entity.kind });
    }

    return rendered;
  }

  function getSurvivorPosition() {
    const survivor = entities.get(SURVIVOR_KEY);

    if (!survivor) {
      return null;
    }

    return { x: survivor.renderX, y: survivor.renderY };
  }

  function reset() {
    entities.clear();
  }

  return {
    setSurvivor,
    syncZombies,
    advance,
    getRenderEntities,
    getSurvivorPosition,
    reset,
  };
}
