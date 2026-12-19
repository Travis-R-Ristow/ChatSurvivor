import { ZOMBIE_DRIFT_SNAP_DISTANCE } from "./constants.js";
import { stepMovement } from "./world.js";

export function createLocalZombie() {
  let initialized = false;
  let worldX = 0;
  let worldY = 0;

  function reset() {
    initialized = false;
    worldX = 0;
    worldY = 0;
  }

  function move(model, inputX, inputY, speed, deltaSeconds) {
    if (!initialized) {
      return;
    }

    const moved = stepMovement(model, worldX, worldY, inputX, inputY, speed, deltaSeconds);
    worldX = moved.x;
    worldY = moved.y;
  }

  function reconcileAuthoritative(authoritativeX, authoritativeY) {
    if (!initialized) {
      worldX = authoritativeX;
      worldY = authoritativeY;
      initialized = true;
      return;
    }

    const driftDistance = Math.hypot(authoritativeX - worldX, authoritativeY - worldY);

    if (driftDistance > ZOMBIE_DRIFT_SNAP_DISTANCE) {
      worldX = authoritativeX;
      worldY = authoritativeY;
    }
  }

  function getPosition() {
    return { x: worldX, y: worldY };
  }

  function isInitialized() {
    return initialized;
  }

  return {
    reset,
    move,
    reconcileAuthoritative,
    getPosition,
    isInitialized,
  };
}
