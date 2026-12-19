import {
  PREDICTION_SMOOTHING_RATE,
  PREDICTION_SNAP_DISTANCE,
  ZOMBIE_MOVEMENT_SPEED,
} from "./constants.js";
import { stepMovement } from "./world.js";

export function createOptimisticZombie() {
  let initialized = false;
  let simulatedX = 0;
  let simulatedY = 0;
  let renderOffsetX = 0;
  let renderOffsetY = 0;

  function reset() {
    initialized = false;
    simulatedX = 0;
    simulatedY = 0;
    renderOffsetX = 0;
    renderOffsetY = 0;
  }

  function predict(model, inputX, inputY, deltaSeconds) {
    if (!initialized) {
      return;
    }

    const moved = stepMovement(model, simulatedX, simulatedY, inputX, inputY, ZOMBIE_MOVEMENT_SPEED, deltaSeconds);
    simulatedX = moved.x;
    simulatedY = moved.y;
  }

  function reconcile(authoritativeX, authoritativeY) {
    if (!initialized) {
      simulatedX = authoritativeX;
      simulatedY = authoritativeY;
      renderOffsetX = 0;
      renderOffsetY = 0;
      initialized = true;
      return;
    }

    const renderedX = simulatedX + renderOffsetX;
    const renderedY = simulatedY + renderOffsetY;
    const errorDistance = Math.hypot(authoritativeX - simulatedX, authoritativeY - simulatedY);
    simulatedX = authoritativeX;
    simulatedY = authoritativeY;

    if (errorDistance > PREDICTION_SNAP_DISTANCE) {
      renderOffsetX = 0;
      renderOffsetY = 0;
      return;
    }

    renderOffsetX = renderedX - authoritativeX;
    renderOffsetY = renderedY - authoritativeY;
  }

  function smooth(deltaSeconds) {
    const retention = Math.exp(-PREDICTION_SMOOTHING_RATE * deltaSeconds);
    renderOffsetX *= retention;
    renderOffsetY *= retention;
  }

  function getPosition() {
    return { x: simulatedX + renderOffsetX, y: simulatedY + renderOffsetY };
  }

  function isInitialized() {
    return initialized;
  }

  return {
    reset,
    predict,
    reconcile,
    smooth,
    getPosition,
    isInitialized,
  };
}
