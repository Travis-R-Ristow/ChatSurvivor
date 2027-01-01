import { stepMovement } from "./world.js";

const MAX_PENDING_INPUTS = 360;
const DEFAULT_IGNORE_ERROR_DISTANCE = 8;
const DEFAULT_SNAP_ERROR_DISTANCE = 64;
const DEFAULT_BLEND_DURATION_SECONDS = 0.16;

export function createLocalZombie() {
  let initialized = false;
  let worldX = 0;
  let worldY = 0;
  let pendingInputs = [];
  let activeCorrection = null;

  function reset() {
    initialized = false;
    worldX = 0;
    worldY = 0;
    pendingInputs = [];
    activeCorrection = null;
  }

  function setPosition(x, y) {
    worldX = x;
    worldY = y;
  }

  function applyInputStep(model, inputX, inputY, speed, deltaSeconds, inputSequence) {
    if (!initialized) {
      return;
    }

    pendingInputs.push({
      inputSequence,
      inputX,
      inputY,
      speed,
      deltaSeconds,
    });

    if (pendingInputs.length > MAX_PENDING_INPUTS) {
      pendingInputs.shift();
    }

    const moved = stepMovement(model, worldX, worldY, inputX, inputY, speed, deltaSeconds);
    setPosition(moved.x, moved.y);
  }

  function replayPendingFrom(model, startX, startY) {
    let replayX = startX;
    let replayY = startY;

    for (const inputSample of pendingInputs) {
      const replayed = stepMovement(
        model,
        replayX,
        replayY,
        inputSample.inputX,
        inputSample.inputY,
        inputSample.speed,
        inputSample.deltaSeconds,
      );
      replayX = replayed.x;
      replayY = replayed.y;
    }

    return { x: replayX, y: replayY };
  }

  function clearPendingInputs() {
    pendingInputs = [];
    activeCorrection = null;
  }

  function reconcileAuthoritative(model, authoritativeX, authoritativeY, lastProcessedInputSequence, options) {
    const ignoreErrorDistance = options?.ignoreErrorDistance ?? DEFAULT_IGNORE_ERROR_DISTANCE;
    const snapErrorDistance = options?.snapErrorDistance ?? DEFAULT_SNAP_ERROR_DISTANCE;
    const blendDurationSeconds = options?.blendDurationSeconds ?? DEFAULT_BLEND_DURATION_SECONDS;

    if (!initialized) {
      setPosition(authoritativeX, authoritativeY);
      initialized = true;
      pendingInputs = [];
      activeCorrection = null;
      return;
    }

    pendingInputs = pendingInputs.filter((inputSample) => {
      return inputSample.inputSequence > lastProcessedInputSequence;
    });
    const replayedPosition = replayPendingFrom(model, authoritativeX, authoritativeY);
    const deltaX = replayedPosition.x - worldX;
    const deltaY = replayedPosition.y - worldY;
    const errorDistance = Math.hypot(deltaX, deltaY);

    if (errorDistance < ignoreErrorDistance) {
      return;
    }

    if (errorDistance >= snapErrorDistance) {
      setPosition(replayedPosition.x, replayedPosition.y);
      activeCorrection = null;
      return;
    }

    activeCorrection = {
      targetX: replayedPosition.x,
      targetY: replayedPosition.y,
      remainingSeconds: blendDurationSeconds,
    };
  }

  function advanceCorrection(deltaSeconds) {
    if (!activeCorrection) {
      return;
    }

    const remainingBefore = activeCorrection.remainingSeconds;
    const blendFactor = remainingBefore <= 0 ? 1 : Math.min(1, deltaSeconds / remainingBefore);
    const nextRemaining = Math.max(0, remainingBefore - deltaSeconds);
    setPosition(
      worldX + (activeCorrection.targetX - worldX) * blendFactor,
      worldY + (activeCorrection.targetY - worldY) * blendFactor,
    );
    activeCorrection.remainingSeconds = nextRemaining;

    if (nextRemaining <= 0.0001) {
      setPosition(activeCorrection.targetX, activeCorrection.targetY);
      activeCorrection = null;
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
    applyInputStep,
    clearPendingInputs,
    reconcileAuthoritative,
    advanceCorrection,
    getPosition,
    isInitialized,
  };
}
