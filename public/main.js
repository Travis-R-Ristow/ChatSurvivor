import {
  GAME_STATE_MAIN_MENU,
  GAME_STATE_ZOMBIE_LOBBY,
  GAME_STATE_IN_GAME,
  GAME_STATE_GAME_OVER,
  MOVABLE_ZONE_FRACTION,
  MOVEMENT_SPEED,
  NETWORK_BROADCAST_INTERVAL_MS,
  REMOTE_ENTITY_BROADCAST_INTERVAL_MS,
  POWERUP_ACTIVATION_KEY,
  POWERUP_PUSHBACK_EDGE_PADDING,
  POWERUP_PUSHBACK_RADIUS,
  POWERUP_PUSHBACK_VISUAL_MS,
  POWERUP_SHIELD_PUSH_DISTANCE,
  POWERUP_SHIELD_RADIUS,
  POWERUP_SLOW_RADIUS,
  POWERUP_TYPE_PUSHBACK,
  POWERUP_TYPE_SHIELD,
  POWERUP_TYPE_SLOW,
  POWERUP_TYPE_SPEED,
  SURVIVOR_CONTACT_BOUNCE_DISTANCE,
  SURVIVOR_CONTACT_TILE_FRACTION,
  SURVIVOR_INVULNERABILITY_MS,
  SURVIVOR_MAX_HEARTS,
  SURVIVOR_SPEED_BOOST_MULTIPLIER,
  ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS,
  ZOMBIE_MOVEMENT_SPEED,
  ZOMBIE_SLOW_MULTIPLIER,
  applyModRuntimeChanges,
  createModRuntimeChanges,
  refreshModRuntimeFromLocalConfig
} from './game/constants.js';
import {
  createWorldModel,
  reconcileOwnedWorld,
  createWorldSyncPayload,
  applyWorldState,
  resetWorldModel,
  moveWithCollision,
  findOpenTileCenter
} from './game/world.js';
import { createInputController } from './game/input.js';
import { createRenderer } from './game/renderer.js';
import { createZombieManager } from './game/zombies.js';
import { createPowerUpManager } from './game/powerups.js';
import { createLocalZombie } from './game/local-zombie.js';
import { createRemoteEntitySmoother } from './game/remote-entities.js';
import { updatePauseUi } from './game/pause-ui.js';
import {
  updateEffectsHud as updateEffectsHudUi,
  updateHeartsHud,
  updateInventoryHud,
  updateSurvivalTimeHud,
  updateZombieCountHud
} from './game/hud-ui.js';
import { createRoomCodeUiController } from './game/room-code-ui.js';
import { dispatchMessageByType } from './game/message-dispatch.js';
import { createToastController } from './game/toast-ui.js';
import { emitModHook } from './game/mod-hooks.js';
import {
  createActiveSettingsChanges,
  createDefaultUserSettings,
  loadUserSettings
} from './game/user-settings.js';
import { createSettingsUi } from './game/settings-ui.js';

let userSettingsProfile;
let userSettingsLoadError;
let userSettingsStorage;

try {
  userSettingsStorage = window.localStorage;
  userSettingsProfile = loadUserSettings(userSettingsStorage);
} catch (error) {
  userSettingsProfile = createDefaultUserSettings();
  userSettingsLoadError = error;
}

refreshModRuntimeFromLocalConfig(createActiveSettingsChanges(userSettingsProfile));

const canvas = document.querySelector('#game');
const mainMenu = document.querySelector('#main-menu');
const zombieLobby = document.querySelector('#zombie-lobby');
const survivorButton = document.querySelector('#survivor-button');
const zombieButton = document.querySelector('#zombie-button');
const zombieBackButton = document.querySelector('#zombie-back-button');
const joinButton = document.querySelector('#join-button');
const joinCodeInput = document.querySelector('#join-code-input');
const menuStatus = document.querySelector('#menu-status');
const roomCodeHud = document.querySelector('#room-code');
const roomCodeLabel = document.querySelector('#room-code-label');
const roomCodeValue = document.querySelector('#room-code-value');
const copyCodeButton = document.querySelector('#copy-code-button');
const shareLinkButton = document.querySelector('#share-link-button');
const heartsHud = document.querySelector('#hearts');
const heartElements = Array.from(document.querySelectorAll('.heart'));
const matchStatsHud = document.querySelector('#match-stats');
const zombieCountHud = document.querySelector('#zombie-count-value');
const survivalTimeHud = document.querySelector('#survival-time');
const survivalTimeValue = document.querySelector('#survival-time-value');
const powerUpsHud = document.querySelector('#powerups');
const powerUpSlots = Array.from(document.querySelectorAll('.powerup-slot'));
const effectsHud = document.querySelector('#effects');
const effectTimers = Array.from(
  document.querySelectorAll('#effects .effect-timer')
);
const gameToast = document.querySelector('#game-toast');
const gameOverPanel = document.querySelector('#game-over');
const gameOverTitle = document.querySelector('#game-over-title');
const gameOverSubtitle = document.querySelector('#game-over-subtitle');
const gameOverBackButton = document.querySelector('#game-over-back');
const pauseOverlay = document.querySelector('#pause-overlay');
const pauseTitle = document.querySelector('#pause-title');
const pauseSubtitle = document.querySelector('#pause-subtitle');
const pauseResumeButton = document.querySelector('#pause-resume-button');
const pauseResyncButton = document.querySelector('#pause-resync-button');
const pauseLeaveButton = document.querySelector('#pause-leave-button');
const pauseToggleButton = document.querySelector('#pause-toggle-button');
const feedbackLoadingIndicator = document.querySelector('#feedback-loading-indicator');
const lt3WidgetScript = document.querySelector('#lt3-widget-script');
const settingsOpenButton = document.querySelector('#settings-open-button');
const settingsDialog = document.querySelector('#settings-dialog');
const settingsForm = document.querySelector('#settings-form');
const settingsFields = document.querySelector('#settings-fields');
const settingsUseDefaults = document.querySelector('#settings-use-defaults');
const settingsToast = document.querySelector('#settings-toast');
const settingsImportButton = document.querySelector('#settings-import-button');
const settingsExportButton = document.querySelector('#settings-export-button');
const settingsImportInput = document.querySelector('#settings-import-input');
const settingsCloseButton = document.querySelector('#settings-close-button');
const gameShell = document.querySelector('.game-shell');
const pauseUiElements = {
  pauseOverlay,
  pauseTitle,
  pauseSubtitle,
  pauseResumeButton,
  pauseResyncButton,
  pauseLeaveButton,
  pauseToggleButton
};
const renderer = createRenderer(canvas);
const worldModel = createWorldModel();
const menuPreviewWorldModel = createWorldModel();
const input = createInputController();
const zombieManager = createZombieManager();
const powerUpManager = createPowerUpManager();
const localZombie = createLocalZombie();
const remoteSmoother = createRemoteEntitySmoother();
const roomCodeUi = createRoomCodeUiController(roomCodeLabel, roomCodeValue);
const toastController = createToastController(gameToast);
const settingsUi = createSettingsUi({
  dialog: settingsDialog,
  form: settingsForm,
  fieldsContainer: settingsFields,
  useDefaultsInput: settingsUseDefaults,
  toast: settingsToast,
  importButton: settingsImportButton,
  exportButton: settingsExportButton,
  importInput: settingsImportInput,
  openButton: settingsOpenButton,
  closeButton: settingsCloseButton,
  storage: userSettingsStorage,
  initialProfile: userSettingsProfile,
  onApply(profile) {
    userSettingsProfile = profile;
    refreshModRuntimeFromLocalConfig(createActiveSettingsChanges(profile));
    resetWorldModel(worldModel);
    resetWorldModel(menuPreviewWorldModel);
    clearMenuStatus();
    renderCurrentFrame();
  }
});

let activeSocket;
let activeJoinCode;
let activeRole;
let survivorToken;
let assignedZombieId;
let gameState = GAME_STATE_MAIN_MENU;
let isPaused = false;
let pauseReason = 'manual';
let pauseLeaveConfirmArmed = false;
let pauseLeaveConfirmResetTimeout;
let survivorWorldX = 0;
let survivorWorldY = 0;
let survivorHearts = SURVIVOR_MAX_HEARTS;
let zombieSlowActive = false;
let survivorSpeedActive = false;
let survivorShieldActive = false;
let survivorPushbackPulseSequence = 0;
let survivorPushbackPulseStartedAt = 0;
let survivorPushbackPulseVisibleUntil = 0;
let lastReceivedPushbackPulseSequence = 0;
let survivorInvulnerableUntil = 0;
let survivedMilliseconds = 0;
let lastFrameAt = performance.now();
let lastSurvivorStateSyncAt = 0;
let lastSentSurvivorX = 0;
let lastSentSurvivorY = 0;
let lastEntitiesSyncAt = 0;
let lastZombieSelfStateSyncAt = 0;
let lastZombieRelocationCheckAt = 0;
let nextZombieInputSequence = 0;
let zombieInputStepAccumulatorSeconds = 0;
let survivorSpeedDirectionX = 0;
let survivorSpeedDirectionY = 0;
let remoteSurvivorLastX;
let remoteSurvivorLastY;
let remoteSurvivorDirectionX = 0;
let remoteSurvivorDirectionY = 0;
let menuPreviewInertiaVelocityX = 0;
let menuPreviewInertiaVelocityY = 0;
let menuPreviewDragPointerId;
let menuPreviewDragLastX = 0;
let menuPreviewDragLastY = 0;
let menuPreviewDragLastTime = 0;
let menuPreviewLastReconcileAt = 0;

const ZOMBIE_RELOCATION_FALLBACK_INTERVAL_MS = 1000;
const MENU_PREVIEW_CAMERA_SPEED_X = 18;
const MENU_PREVIEW_CAMERA_SPEED_Y = 11;
const MENU_PREVIEW_DRAG_SENSITIVITY = 1.2;
const MENU_PREVIEW_INERTIA_DAMPING = 3.1;
const MENU_PREVIEW_MAX_FLICK_SPEED = 2400;
const MENU_PREVIEW_RECONCILE_INTERVAL_MS = 48;
const MENU_PREVIEW_VELOCITY_BLEND = 0.45;
const MENU_PREVIEW_VELOCITY_DEADZONE = 8;

function isPushbackPulseActive(now) {
  return now < survivorPushbackPulseVisibleUntil;
}

function getPushbackPulseProgress(now) {
  if (!isPushbackPulseActive(now)) {
    return null;
  }

  const duration = Math.max(1, POWERUP_PUSHBACK_VISUAL_MS);
  return Math.max(0, Math.min(1, (now - survivorPushbackPulseStartedAt) / duration));
}

function triggerPushbackPulse(now) {
  survivorPushbackPulseSequence += 1;
  survivorPushbackPulseStartedAt = now;
  survivorPushbackPulseVisibleUntil = now + POWERUP_PUSHBACK_VISUAL_MS;
}

function applyRemotePushbackPulse(pushbackPulseSequence) {
  if (
    typeof pushbackPulseSequence !== 'number' ||
    !Number.isInteger(pushbackPulseSequence)
  ) {
    return;
  }

  if (pushbackPulseSequence <= lastReceivedPushbackPulseSequence) {
    return;
  }

  lastReceivedPushbackPulseSequence = pushbackPulseSequence;
  survivorPushbackPulseStartedAt = Date.now();
  survivorPushbackPulseVisibleUntil =
    survivorPushbackPulseStartedAt + POWERUP_PUSHBACK_VISUAL_MS;
}

function sendPauseState(paused, reason) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  if (gameState !== GAME_STATE_IN_GAME) {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncPauseState',
      paused,
      reason
    })
  );
}

function resetPauseLeaveConfirmation() {
  pauseLeaveConfirmArmed = false;

  if (pauseLeaveConfirmResetTimeout) {
    clearTimeout(pauseLeaveConfirmResetTimeout);
    pauseLeaveConfirmResetTimeout = undefined;
  }
}

function updatePauseLeaveButtonUi() {
  if (!pauseLeaveButton) {
    return;
  }

  if (!pauseLeaveConfirmArmed) {
    pauseLeaveButton.textContent = 'Leave to Menu';
    pauseLeaveButton.classList.remove('confirming');
    return;
  }

  pauseLeaveButton.textContent = 'Click again to leave';
  pauseLeaveButton.classList.add('confirming');
}

function leaveToMainMenu() {
  const socket = activeSocket;
  clearMenuStatus();
  resetSession();
  showMainMenu();

  if (socket) {
    socket.close();
  }
}

function setPauseState(paused, reason) {
  if (gameState !== GAME_STATE_IN_GAME) {
    return;
  }

  resetPauseLeaveConfirmation();
  isPaused = paused;
  pauseReason = reason === 'focus' ? 'focus' : 'manual';
  emitModHook('onPauseStateChanged', {
    paused,
    reason: pauseReason,
    role: activeRole
  });
  applyGameState();

  if (paused) {
    renderFrame();
  }
}

function toggleHostPause() {
  if (activeRole !== 'survivor') {
    return;
  }

  if (gameState !== GAME_STATE_IN_GAME) {
    return;
  }

  const nextPaused = !isPaused;
  const reason = 'manual';
  setPauseState(nextPaused, reason);
  sendPauseState(nextPaused, reason);
}

function sendWorldSync(force) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  const payload = createWorldSyncPayload(
    worldModel,
    activeRole,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    force,
    Date.now()
  );

  if (!payload) {
    return;
  }

  activeSocket.send(JSON.stringify(payload));
}

function sendSurvivorState(force) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  const now = Date.now();
  const survivorX = survivorWorldX;
  const survivorY = survivorWorldY;
  const hasMoved =
    survivorX !== lastSentSurvivorX || survivorY !== lastSentSurvivorY;

  if (!force && !hasMoved) {
    return;
  }

  if (!force && now - lastSurvivorStateSyncAt < NETWORK_BROADCAST_INTERVAL_MS) {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncSurvivorState',
      survivorX,
      survivorY
    })
  );
  lastSurvivorStateSyncAt = now;
  lastSentSurvivorX = survivorX;
  lastSentSurvivorY = survivorY;
}

function sendEntities(force) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  const now = Date.now();

  if (!force && now - lastEntitiesSyncAt < REMOTE_ENTITY_BROADCAST_INTERVAL_MS) {
    return;
  }

  if (!force && !zombieManager.hasZombies()) {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncEntities',
      entities: zombieManager.snapshot(),
      slowActive: powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, now),
      speedActive: powerUpManager.isEffectActive(POWERUP_TYPE_SPEED, now),
      shieldActive: powerUpManager.isEffectActive(POWERUP_TYPE_SHIELD, now),
      invulnerableUntil: survivorInvulnerableUntil,
      pushbackPulseSequence: survivorPushbackPulseSequence
    })
  );
  lastEntitiesSyncAt = now;
}

function sendZombieSelfStates(force) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  const now = Date.now();

  if (
    !force &&
    now - lastZombieSelfStateSyncAt < ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS
  ) {
    return;
  }

  if (!force && !zombieManager.hasZombies()) {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncZombieSelfStates',
      states: zombieManager.snapshotWithProcessedInputs(),
      slowActive: powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, now),
      speedActive: powerUpManager.isEffectActive(POWERUP_TYPE_SPEED, now),
      shieldActive: powerUpManager.isEffectActive(POWERUP_TYPE_SHIELD, now),
      invulnerableUntil: survivorInvulnerableUntil,
      pushbackPulseSequence: survivorPushbackPulseSequence
    })
  );
  lastZombieSelfStateSyncAt = now;
}

function sendZombieInputSample(inputX, inputY, inputSequence) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return false;
  }

  if (activeRole !== 'zombie') {
    return false;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'zombieInput',
      inputX,
      inputY,
      inputSequence
    })
  );
  return true;
}

function sendRuntimeConfigState() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return false;
  }

  if (activeRole !== 'survivor') {
    return false;
  }

  refreshModRuntimeFromLocalConfig(createActiveSettingsChanges(userSettingsProfile));
  activeSocket.send(
    JSON.stringify({
      type: 'syncRuntimeConfig',
      changes: createModRuntimeChanges()
    })
  );
  return true;
}

function sendHealth() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncHealth',
      hearts: survivorHearts
    })
  );
}

function sendInventory() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  activeSocket.send(
    JSON.stringify({
      type: 'syncInventory',
      slots: powerUpManager.getInventoryTypes()
    })
  );
}

function activateHeldPowerUp() {
  if (activeRole !== 'survivor') {
    return;
  }

  const now = Date.now();
  const activatedType = powerUpManager.activate(now);

  if (!activatedType) {
    return;
  }

  emitModHook('onPowerUpActivated', {
    type: activatedType,
    activatedAt: now,
    survivorWorldX,
    survivorWorldY
  });

  if (activatedType === POWERUP_TYPE_PUSHBACK) {
    zombieManager.pushToRadiusFrom(
      worldModel,
      survivorWorldX,
      survivorWorldY,
      POWERUP_PUSHBACK_RADIUS,
      POWERUP_PUSHBACK_RADIUS + POWERUP_PUSHBACK_EDGE_PADDING
    );
    triggerPushbackPulse(now);
    sendEntities(true);
    sendZombieSelfStates(true);
  }

  if (activatedType === POWERUP_TYPE_SHIELD) {
    survivorShieldActive = true;
    sendEntities(true);
    sendZombieSelfStates(true);
  }

  updateInventoryHud(powerUpSlots, powerUpManager.getInventoryTypes());
  updateEffectsHudUi(effectTimers, powerUpManager.getActiveEffects(now));
  sendInventory();
}

function applyZombieContact(now) {
  if (survivorShieldActive) {
    return;
  }

  if (survivorHearts <= 0 || now < survivorInvulnerableUntil) {
    return;
  }

  const contactDistance = worldModel.tileSize * SURVIVOR_CONTACT_TILE_FRACTION;

  for (const zombie of zombieManager.snapshot()) {
    const offsetX = survivorWorldX - zombie.x;
    const offsetY = survivorWorldY - zombie.y;
    const distance = Math.hypot(offsetX, offsetY);

    if (distance > contactDistance) {
      continue;
    }

    const normalX = distance > 0.001 ? offsetX / distance : 1;
    const normalY = distance > 0.001 ? offsetY / distance : 0;
    const bounceDistance =
      SURVIVOR_CONTACT_BOUNCE_DISTANCE + Math.max(0, contactDistance - distance);
    const bounced = moveWithCollision(
      worldModel,
      survivorWorldX,
      survivorWorldY,
      normalX * bounceDistance,
      normalY * bounceDistance
    );
    survivorWorldX = bounced.x;
    survivorWorldY = bounced.y;
    updateSurvivorCamera();

    survivorHearts -= 1;
    survivorInvulnerableUntil = now + SURVIVOR_INVULNERABILITY_MS;
    emitModHook('onSurvivorDamaged', {
      damagedAt: now,
      remainingHearts: survivorHearts,
      survivorWorldX,
      survivorWorldY
    });
    updateHeartsHud(heartElements, survivorHearts);
    sendHealth();
    sendEntities(true);
    sendZombieSelfStates(true);

    if (survivorHearts <= 0) {
      triggerGameOver();
    }

    return;
  }
}

function triggerGameOver() {
  if (activeSocket && activeSocket.readyState === WebSocket.OPEN) {
    activeSocket.send(JSON.stringify({ type: 'gameOver' }));
  }

  showGameOver('died');
}

function showGameOver(outcome) {
  if (outcome === 'won') {
    gameOverTitle.textContent = 'You Win!';
    gameOverSubtitle.textContent = '\u{1F389} The survivor fell. \u{1F389}';
  } else {
    gameOverTitle.textContent = 'You Died';
    gameOverSubtitle.textContent = 'The zombies got you.';
  }

  isPaused = false;
  pauseReason = 'manual';
  survivorSpeedActive = false;
  survivorShieldActive = false;
  survivorSpeedDirectionX = 0;
  survivorSpeedDirectionY = 0;
  survivorPushbackPulseStartedAt = 0;
  survivorPushbackPulseVisibleUntil = 0;
  gameState = GAME_STATE_GAME_OVER;
  emitModHook('onGameOver', {
    outcome,
    role: activeRole
  });
  applyGameState();
}

function buildEntities() {
  const entities = [];
  const now = Date.now();
  const pushbackPulseProgress = getPushbackPulseProgress(now);
  const slowAuraActive =
    activeRole === 'survivor'
      ? powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, now)
      : zombieSlowActive;
  const speedAuraActive =
    activeRole === 'survivor'
      ? powerUpManager.isEffectActive(POWERUP_TYPE_SPEED, now)
      : survivorSpeedActive;

  if (activeRole === 'survivor') {
    entities.push({
      worldX: survivorWorldX,
      worldY: survivorWorldY,
      kind: 'survivor',
      slowAuraActive,
      speedAuraActive,
      speedDirectionX: survivorSpeedDirectionX,
      speedDirectionY: survivorSpeedDirectionY,
      invulnerableUntil: survivorInvulnerableUntil,
      invulnerabilityWindowMs: SURVIVOR_INVULNERABILITY_MS,
      shieldActive: survivorShieldActive,
      pushbackPulseProgress,
      isSelf: true
    });

    const groundPowerUp = powerUpManager.getGroundPowerUp();

    if (groundPowerUp) {
      entities.push({
        worldX: groundPowerUp.x,
        worldY: groundPowerUp.y,
        kind: 'powerup',
        powerupType: groundPowerUp.type,
        isSelf: false
      });
    }

    for (const zombie of zombieManager.snapshot()) {
      entities.push({
        worldX: zombie.x,
        worldY: zombie.y,
        kind: 'zombie',
        isSelf: false
      });
    }

    return entities;
  }

  const renderEntities = [];

  for (const entity of remoteSmoother.getRenderEntities()) {
    let speedDirectionX = 0;
    let speedDirectionY = 0;

    if (entity.kind === 'survivor') {
      if (
        typeof remoteSurvivorLastX === 'number' &&
        typeof remoteSurvivorLastY === 'number'
      ) {
        const deltaX = entity.worldX - remoteSurvivorLastX;
        const deltaY = entity.worldY - remoteSurvivorLastY;
        const deltaDistance = Math.hypot(deltaX, deltaY);

        if (deltaDistance > 0.001) {
          remoteSurvivorDirectionX = deltaX / deltaDistance;
          remoteSurvivorDirectionY = deltaY / deltaDistance;
        } else {
          remoteSurvivorDirectionX = 0;
          remoteSurvivorDirectionY = 0;
        }
      }

      remoteSurvivorLastX = entity.worldX;
      remoteSurvivorLastY = entity.worldY;
      speedDirectionX = remoteSurvivorDirectionX;
      speedDirectionY = remoteSurvivorDirectionY;
    }

    renderEntities.push({
      worldX: entity.worldX,
      worldY: entity.worldY,
      kind: entity.kind,
      slowAuraActive: entity.kind === 'survivor' && slowAuraActive,
      speedAuraActive: entity.kind === 'survivor' && speedAuraActive,
      speedDirectionX,
      speedDirectionY,
      invulnerableUntil:
        entity.kind === 'survivor' ? survivorInvulnerableUntil : 0,
      invulnerabilityWindowMs: SURVIVOR_INVULNERABILITY_MS,
      shieldActive: entity.kind === 'survivor' && survivorShieldActive,
      pushbackPulseProgress:
        entity.kind === 'survivor' ? pushbackPulseProgress : null,
      isSelf: false
    });
  }

  if (localZombie.isInitialized()) {
    const self = localZombie.getPosition();
    renderEntities.push({
      worldX: self.x,
      worldY: self.y,
      kind: 'zombie',
      isSelf: true
    });
  }

  return renderEntities;
}

function renderFrame() {
  if (!renderer.hasContext()) {
    renderer.renderFallback();
    return;
  }

  renderer.renderFrame({
    chunks: [...worldModel.ownedWorld.values()],
    cameraX: worldModel.cameraX,
    cameraY: worldModel.cameraY,
    chunkSize: worldModel.chunkSize,
    chunkGridSize: worldModel.chunkGridSize,
    tileSize: worldModel.tileSize,
    entities: buildEntities()
  });
}

function renderMenuPreviewFrame() {
  if (!renderer.hasContext()) {
    renderer.renderFallback();
    return;
  }

  if (menuPreviewWorldModel.ownedWorld.size === 0) {
    reconcileOwnedWorld(
      menuPreviewWorldModel,
      'survivor',
      renderer.getCanvasWidth(),
      renderer.getCanvasHeight(),
      Date.now()
    );
  }

  renderer.renderFrame({
    chunks: [...menuPreviewWorldModel.ownedWorld.values()],
    cameraX: menuPreviewWorldModel.cameraX,
    cameraY: menuPreviewWorldModel.cameraY,
    chunkSize: menuPreviewWorldModel.chunkSize,
    chunkGridSize: menuPreviewWorldModel.chunkGridSize,
    tileSize: menuPreviewWorldModel.tileSize,
    entities: []
  });
}

function renderCurrentFrame() {
  if (gameState === GAME_STATE_MAIN_MENU || gameState === GAME_STATE_ZOMBIE_LOBBY) {
    renderMenuPreviewFrame();
    return;
  }

  renderFrame();
}

function enterGame() {
  resetMenuPreviewDragState(true);
  gameState = GAME_STATE_IN_GAME;
  applyGameState();
  renderFrame();
}

function handleRoomJoinedMessage(message) {
  activeRole = message.role;
  assignedZombieId = message.assignedId;
  isPaused = false;
  pauseReason = 'manual';
  survivorPushbackPulseSequence = 0;
  lastReceivedPushbackPulseSequence = 0;
  survivorPushbackPulseStartedAt = 0;
  survivorPushbackPulseVisibleUntil = 0;
  lastZombieRelocationCheckAt = 0;
  survivorSpeedDirectionX = 0;
  survivorSpeedDirectionY = 0;
  remoteSurvivorLastX = undefined;
  remoteSurvivorLastY = undefined;
  remoteSurvivorDirectionX = 0;
  remoteSurvivorDirectionY = 0;
  survivorHearts = SURVIVOR_MAX_HEARTS;
  survivorSpeedActive = false;
  survivorShieldActive = false;
  updateHeartsHud(heartElements, SURVIVOR_MAX_HEARTS);
  updateInventoryHud(powerUpSlots, []);

  if (activeRole === 'zombie') {
    localZombie.reset();
    remoteSmoother.reset();
    remoteSmoother.setSurvivor(message.survivorX, message.survivorY);
    worldModel.cameraX = message.survivorX;
    worldModel.cameraY = message.survivorY;
  }

  enterGame();
  reconcileOwnedWorld(
    worldModel,
    activeRole,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    Date.now()
  );

  if (activeRole === 'survivor') {
    const spawn = findOpenTileCenter(worldModel, 0, 0, 24);
    survivorWorldX = spawn.x;
    survivorWorldY = spawn.y;
    worldModel.cameraX = spawn.x;
    worldModel.cameraY = spawn.y;
    reconcileOwnedWorld(
      worldModel,
      activeRole,
      renderer.getCanvasWidth(),
      renderer.getCanvasHeight(),
      Date.now()
    );
    powerUpManager.start(Date.now());
  }

  sendWorldSync(true);
  sendRuntimeConfigState();
  sendSurvivorState(true);
  sendZombieSelfStates(true);
  emitModHook('onRoomJoined', {
    role: activeRole,
    assignedZombieId: assignedZombieId ?? null,
    joinCode: activeJoinCode ?? null
  });
}

function handleEntityStateMessage(message) {
  if (activeRole !== 'zombie') {
    return;
  }

  remoteSmoother.syncZombies(message.entities, assignedZombieId);
  updateZombieCountHud(zombieCountHud, message.entities.length);
  zombieSlowActive = message.slowActive === true;
  survivorSpeedActive = message.speedActive === true;
  survivorShieldActive = message.shieldActive === true;
  survivorInvulnerableUntil = message.invulnerableUntil;
  applyRemotePushbackPulse(message.pushbackPulseSequence);
}

function handleZombieSelfStateMessage(message) {
  if (activeRole !== 'zombie') {
    return;
  }

  zombieSlowActive = message.slowActive === true;
  survivorSpeedActive = message.speedActive === true;
  survivorShieldActive = message.shieldActive === true;
  survivorInvulnerableUntil = message.invulnerableUntil;
  applyRemotePushbackPulse(message.pushbackPulseSequence);
  localZombie.reconcileAuthoritative(
    worldModel,
    message.x,
    message.y,
    message.lastProcessedInputSequence,
    {
      ignoreErrorDistance: 8,
      snapErrorDistance: 64,
      blendDurationSeconds: 0.16
    }
  );
}

function handleRuntimeConfigStateMessage(message) {
  if (activeRole !== 'zombie') {
    return;
  }

  try {
    applyModRuntimeChanges(message.changes);
    localZombie.clearPendingInputs();
  } catch (error) {
    console.error('Invalid host mod configuration', error);
    showGameToast('Host mod configuration was invalid. Reconnect or ask the host to resync.', 'error', 5200);
  }
}

function handleZombieJoinedMessage(message) {
  if (activeRole !== 'survivor') {
    return;
  }

  zombieManager.spawn(
    message.zombieId,
    worldModel,
    survivorWorldX,
    survivorWorldY,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight()
  );
  updateZombieCountHud(zombieCountHud, zombieManager.snapshot().length);
  sendEntities(true);
  sendZombieSelfStates(true);
  sendHealth();
  sendInventory();
}

function handleZombieLeftMessage(message) {
  if (activeRole !== 'survivor') {
    return;
  }

  zombieManager.remove(message.zombieId);
  updateZombieCountHud(zombieCountHud, zombieManager.snapshot().length);
  sendEntities(true);
}

function handleZombieInputMessage(message) {
  if (activeRole !== 'survivor') {
    return;
  }

  zombieManager.setInput(
    message.zombieId,
    message.inputX,
    message.inputY,
    message.inputSequence
  );
}

const socketMessageHandlers = {
  roomJoined: handleRoomJoinedMessage,
  pauseState(message) {
    setPauseState(message.paused === true, message.reason);
  },
  worldState(message) {
    applyWorldState(worldModel, message);
    renderFrame();
  },
  survivorState(message) {
    remoteSmoother.setSurvivor(message.survivorX, message.survivorY);
  },
  entityState: handleEntityStateMessage,
  zombieSelfState: handleZombieSelfStateMessage,
  healthState(message) {
    if (activeRole === 'zombie') {
      updateHeartsHud(heartElements, message.hearts);
    }
  },
  inventoryState(message) {
    if (activeRole === 'zombie') {
      updateInventoryHud(powerUpSlots, message.slots);
    }
  },
  gameOver() {
    if (activeRole === 'zombie') {
      showGameOver('won');
    }
  },
  zombieJoined: handleZombieJoinedMessage,
  zombieLeft: handleZombieLeftMessage,
  zombieInput: handleZombieInputMessage,
  runtimeConfigState: handleRuntimeConfigStateMessage
};

function connectRoom(joinCode, role, survivorAuthToken) {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  activeSocket = new WebSocket(`${protocol}//${window.location.host}/ws`);
  activeJoinCode = joinCode;

  activeSocket.addEventListener('open', () => {
    const joinMessage = {
      type: 'joinRoom',
      joinCode,
      role
    };

    if (role === 'survivor' && survivorAuthToken) {
      joinMessage.survivorToken = survivorAuthToken;
    }

    activeSocket.send(JSON.stringify(joinMessage));
  });

  activeSocket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    dispatchMessageByType(message, socketMessageHandlers);
  });

  activeSocket.addEventListener('close', (event) => {
    activeSocket = undefined;

    if (gameState === GAME_STATE_GAME_OVER) {
      return;
    }

    const wasInGame = gameState === GAME_STATE_IN_GAME;
    resetSession();
    showMainMenu();
    emitModHook('onRoomDisconnected', {
      reason: event.reason || 'Disconnected from the room',
      wasInGame
    });

    if (wasInGame) {
      showMenuStatus(event.reason || 'Disconnected from the room');
    }
  });
}

function applyGameState() {
  const isMainMenu = gameState === GAME_STATE_MAIN_MENU;
  const isZombieLobby = gameState === GAME_STATE_ZOMBIE_LOBBY;
  const isInGame = gameState === GAME_STATE_IN_GAME;
  const isGameOver = gameState === GAME_STATE_GAME_OVER;
  const isMenuPreview = isMainMenu || isZombieLobby;
  mainMenu.hidden = !isMainMenu;
  zombieLobby.hidden = !isZombieLobby;
  canvas.hidden = false;
  roomCodeHud.hidden = !(isInGame && activeRole === 'survivor');
  heartsHud.hidden = !isInGame;
  powerUpsHud.hidden = !isInGame;
  matchStatsHud.hidden = !isInGame;
  survivalTimeHud.hidden = !(isInGame && activeRole === 'survivor');
  effectsHud.hidden = !(isInGame && activeRole === 'survivor');
  gameOverPanel.hidden = !isGameOver;
  settingsOpenButton.hidden = !isMainMenu;
  if (!isMainMenu) {
    settingsUi.close();
  }
  updatePauseUi(pauseUiElements, {
    isInGame,
    isPaused,
    activeRole
  });
  updatePauseLeaveButtonUi();
  if (!isInGame) {
    toastController.hide();
  }
  gameShell.classList.toggle('menu-preview', isMenuPreview);

  if (isInGame || isGameOver) {
    gameShell.classList.add('game-active');
    return;
  }

  gameShell.classList.remove('game-active');
}

function showZombieLobby() {
  gameState = GAME_STATE_ZOMBIE_LOBBY;
  applyGameState();
}

function showMainMenu() {
  gameState = GAME_STATE_MAIN_MENU;
  applyGameState();
}

function showMenuStatus(message) {
  menuStatus.textContent = message;
  menuStatus.hidden = false;
}

function clearMenuStatus() {
  menuStatus.textContent = '';
  menuStatus.hidden = true;
}

function showGameToast(message, tone, autoDismissMs) {
  toastController.show(message, {
    tone,
    autoDismissMs
  });
}

function showError(message) {
  if (gameState === GAME_STATE_IN_GAME) {
    showGameToast(message, 'error', 3200);
    return;
  }

  showMenuStatus(message);
}

function hideFeedbackLoadingIndicator() {
  if (!feedbackLoadingIndicator) {
    return;
  }

  feedbackLoadingIndicator.hidden = true;
}

function initializeFeedbackWidgetLoadingState() {
  if (!feedbackLoadingIndicator || !lt3WidgetScript) {
    return;
  }

  if (document.readyState === 'complete') {
    hideFeedbackLoadingIndicator();
    return;
  }

  feedbackLoadingIndicator.hidden = false;
  lt3WidgetScript.addEventListener('load', hideFeedbackLoadingIndicator, { once: true });
  lt3WidgetScript.addEventListener('error', () => {
    hideFeedbackLoadingIndicator();
    console.error('Unable to load the feedback widget.');
  }, { once: true });
  window.addEventListener('load', hideFeedbackLoadingIndicator, { once: true });
}

async function joinZombieRoom(joinCode, reportThroughInput) {
  if (!roomCodeUi.isValidJoinCode(joinCode)) {
    if (reportThroughInput) {
      joinCodeInput.setCustomValidity('Enter a six-digit join code');
      joinCodeInput.reportValidity();
    } else {
      showError('Invalid join link');
    }

    return false;
  }

  if (reportThroughInput) {
    joinCodeInput.setCustomValidity('');
  } else {
    clearMenuStatus();
  }

  let response;

  try {
    response = await fetch(`/api/rooms/${joinCode}`);
  } catch {
    if (reportThroughInput) {
      joinCodeInput.setCustomValidity('Could not reach the server');
      joinCodeInput.reportValidity();
    } else {
      showError('Could not reach the server');
    }

    return false;
  }

  if (!response.ok) {
    if (reportThroughInput) {
      joinCodeInput.setCustomValidity('Room not found');
      joinCodeInput.reportValidity();
    } else {
      showError('Room not found');
    }

    return false;
  }

  const room = await response.json();
  connectRoom(room.joinCode, 'zombie');
  return true;
}

async function attemptZombieAutoJoinFromUrl() {
  const currentUrl = new URL(window.location.href);
  const role = currentUrl.searchParams.get('role');
  const joinCode = currentUrl.searchParams.get('join');

  if (role !== 'zombie' || !joinCode) {
    return;
  }

  currentUrl.searchParams.delete('role');
  currentUrl.searchParams.delete('join');
  const normalizedSearch = currentUrl.searchParams.toString();
  const normalizedPath = normalizedSearch
    ? `${currentUrl.pathname}?${normalizedSearch}${currentUrl.hash}`
    : `${currentUrl.pathname}${currentUrl.hash}`;
  window.history.replaceState({}, '', normalizedPath);

  await joinZombieRoom(joinCode, false);
}

function resetSession() {
  resetMenuPreviewDragState(true);
  resetPauseLeaveConfirmation();
  activeRole = undefined;
  activeJoinCode = undefined;
  survivorToken = undefined;
  assignedZombieId = undefined;
  isPaused = false;
  pauseReason = 'manual';
  survivorWorldX = 0;
  survivorWorldY = 0;
  survivorHearts = SURVIVOR_MAX_HEARTS;
  survivorInvulnerableUntil = 0;
  survivedMilliseconds = 0;
  updateZombieCountHud(zombieCountHud, 0);
  updateSurvivalTimeHud(survivalTimeValue, 0);
  zombieSlowActive = false;
  survivorSpeedActive = false;
  survivorShieldActive = false;
  survivorPushbackPulseSequence = 0;
  lastReceivedPushbackPulseSequence = 0;
  survivorPushbackPulseStartedAt = 0;
  survivorPushbackPulseVisibleUntil = 0;
  survivorSpeedDirectionX = 0;
  survivorSpeedDirectionY = 0;
  remoteSurvivorLastX = undefined;
  remoteSurvivorLastY = undefined;
  remoteSurvivorDirectionX = 0;
  remoteSurvivorDirectionY = 0;
  lastSurvivorStateSyncAt = 0;
  lastSentSurvivorX = 0;
  lastSentSurvivorY = 0;
  lastEntitiesSyncAt = 0;
  lastZombieSelfStateSyncAt = 0;
  lastZombieRelocationCheckAt = 0;
  nextZombieInputSequence = 0;
  zombieInputStepAccumulatorSeconds = 0;
  zombieManager.clear();
  powerUpManager.clear();
  localZombie.reset();
  remoteSmoother.reset();
  updateInventoryHud(powerUpSlots, []);
  updateEffectsHudUi(effectTimers, powerUpManager.getActiveEffects(Date.now()));
  refreshModRuntimeFromLocalConfig(createActiveSettingsChanges(userSettingsProfile));
  resetWorldModel(worldModel);
  resetWorldModel(menuPreviewWorldModel);
  roomCodeUi.reset();
}

function moveSurvivor(deltaSeconds, now) {
  const previousX = survivorWorldX;
  const previousY = survivorWorldY;
  const movement = input.getMovementAxis();

  if (movement.x !== 0 || movement.y !== 0) {
    const speed =
      MOVEMENT_SPEED *
      (powerUpManager.isEffectActive(POWERUP_TYPE_SPEED, now)
        ? SURVIVOR_SPEED_BOOST_MULTIPLIER
        : 1);
    const deltaX = movement.x * speed * deltaSeconds;
    const deltaY = movement.y * speed * deltaSeconds;
    const moved = moveWithCollision(
      worldModel,
      survivorWorldX,
      survivorWorldY,
      deltaX,
      deltaY
    );
    survivorWorldX = moved.x;
    survivorWorldY = moved.y;
  }

  const movedX = survivorWorldX - previousX;
  const movedY = survivorWorldY - previousY;
  const movedDistance = Math.hypot(movedX, movedY);

  if (movedDistance > 0.001) {
    survivorSpeedDirectionX = movedX / movedDistance;
    survivorSpeedDirectionY = movedY / movedDistance;
  } else {
    survivorSpeedDirectionX = 0;
    survivorSpeedDirectionY = 0;
  }

  updateSurvivorCamera();
}

function applyCameraDeadzone(targetX, targetY) {
  const zoneHalfWidth = renderer.getCanvasWidth() * MOVABLE_ZONE_FRACTION * 0.5;
  const zoneHalfHeight =
    renderer.getCanvasHeight() * MOVABLE_ZONE_FRACTION * 0.5;
  const offsetX = targetX - worldModel.cameraX;
  const offsetY = targetY - worldModel.cameraY;

  if (offsetX > zoneHalfWidth) {
    worldModel.cameraX = targetX - zoneHalfWidth;
  } else if (offsetX < -zoneHalfWidth) {
    worldModel.cameraX = targetX + zoneHalfWidth;
  }

  if (offsetY > zoneHalfHeight) {
    worldModel.cameraY = targetY - zoneHalfHeight;
  } else if (offsetY < -zoneHalfHeight) {
    worldModel.cameraY = targetY + zoneHalfHeight;
  }
}

function updateSurvivorCamera() {
  applyCameraDeadzone(survivorWorldX, survivorWorldY);
}

function resolveZombieSpeed() {
  if (!zombieSlowActive) {
    return ZOMBIE_MOVEMENT_SPEED;
  }

  const survivor = remoteSmoother.getSurvivorPosition();

  if (!survivor) {
    return ZOMBIE_MOVEMENT_SPEED;
  }

  const self = localZombie.getPosition();
  const distanceToSurvivor = Math.hypot(
    self.x - survivor.x,
    self.y - survivor.y
  );

  if (distanceToSurvivor <= POWERUP_SLOW_RADIUS) {
    return ZOMBIE_MOVEMENT_SPEED * ZOMBIE_SLOW_MULTIPLIER;
  }

  return ZOMBIE_MOVEMENT_SPEED;
}

function updateZombieCamera() {
  if (localZombie.isInitialized()) {
    const self = localZombie.getPosition();
    applyCameraDeadzone(self.x, self.y);
    return;
  }

  const survivor = remoteSmoother.getSurvivorPosition();

  if (survivor) {
    applyCameraDeadzone(survivor.x, survivor.y);
  }
}

function relocateZombiesIfNeeded(nowMs, removedChunkCount) {
  const relocationFallbackReady =
    nowMs - lastZombieRelocationCheckAt >= ZOMBIE_RELOCATION_FALLBACK_INTERVAL_MS;

  if (removedChunkCount <= 0 && !relocationFallbackReady) {
    return;
  }

  zombieManager.relocateOutsideLoadedWorld(
    worldModel,
    survivorWorldX,
    survivorWorldY,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight()
  );
  lastZombieRelocationCheckAt = nowMs;
}

function runSurvivorTick(deltaSeconds) {
  const nowMs = Date.now();
  survivorShieldActive = powerUpManager.isEffectActive(POWERUP_TYPE_SHIELD, nowMs);
  moveSurvivor(deltaSeconds, nowMs);
  const removedChunkCount = reconcileOwnedWorld(
    worldModel,
    activeRole,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    nowMs
  );
  relocateZombiesIfNeeded(nowMs, removedChunkCount);
  zombieManager.integrate(
    worldModel,
    deltaSeconds,
    survivorWorldX,
    survivorWorldY,
    powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, nowMs)
  );

  if (survivorShieldActive) {
    zombieManager.pushAwayFrom(
      worldModel,
      survivorWorldX,
      survivorWorldY,
      POWERUP_SHIELD_RADIUS,
      POWERUP_SHIELD_PUSH_DISTANCE
    );
  }

  applyZombieContact(nowMs);

  const inventoryChanged = powerUpManager.update(
    nowMs,
    worldModel,
    survivorWorldX,
    survivorWorldY,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight()
  );

  if (inventoryChanged) {
    updateInventoryHud(powerUpSlots, powerUpManager.getInventoryTypes());
    sendInventory();
  }

  updateEffectsHudUi(effectTimers, powerUpManager.getActiveEffects(nowMs));
  sendWorldSync(false);
  sendSurvivorState(false);
  sendEntities(false);
  sendZombieSelfStates(false);
}

function runZombieTick(deltaSeconds) {
  const stepSeconds = ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS / 1000;
  zombieInputStepAccumulatorSeconds += deltaSeconds;

  while (zombieInputStepAccumulatorSeconds >= stepSeconds) {
    const direction = input.getDirectionAxis();
    nextZombieInputSequence += 1;
    sendZombieInputSample(direction.x, direction.y, nextZombieInputSequence);
    localZombie.applyInputStep(
      worldModel,
      direction.x,
      direction.y,
      resolveZombieSpeed(),
      stepSeconds,
      nextZombieInputSequence
    );
    zombieInputStepAccumulatorSeconds -= stepSeconds;
  }

  localZombie.advanceCorrection(deltaSeconds);
  remoteSmoother.advance(deltaSeconds);
  updateZombieCamera();
}

function isMenuPreviewState() {
  return gameState === GAME_STATE_MAIN_MENU || gameState === GAME_STATE_ZOMBIE_LOBBY;
}

function isMenuPreviewDragOrigin(target) {
  if (!(target instanceof Element)) {
    return false;
  }

  if (!target.closest('#main-menu, #zombie-lobby')) {
    return false;
  }

  if (target.closest('button, input, textarea, select, a, [data-lt3-feedback], label')) {
    return false;
  }

  return true;
}

function beginMenuPreviewDrag(event) {
  if (!isMenuPreviewState()) {
    return;
  }

  if (!isMenuPreviewDragOrigin(event.target)) {
    return;
  }

  menuPreviewDragPointerId = event.pointerId;
  menuPreviewDragLastX = event.clientX;
  menuPreviewDragLastY = event.clientY;
  menuPreviewDragLastTime = event.timeStamp;
  menuPreviewInertiaVelocityX = 0;
  menuPreviewInertiaVelocityY = 0;
  mainMenu.setPointerCapture(event.pointerId);
  event.preventDefault();
}

function updateMenuPreviewDrag(event) {
  if (menuPreviewDragPointerId !== event.pointerId) {
    return;
  }

  if (!isMenuPreviewState()) {
    return;
  }

  const deltaX = (event.clientX - menuPreviewDragLastX) * MENU_PREVIEW_DRAG_SENSITIVITY;
  const deltaY = (event.clientY - menuPreviewDragLastY) * MENU_PREVIEW_DRAG_SENSITIVITY;
  const deltaSeconds = Math.max(0.001, (event.timeStamp - menuPreviewDragLastTime) / 1000);
  const instantVelocityX = -deltaX / deltaSeconds;
  const instantVelocityY = -deltaY / deltaSeconds;

  menuPreviewWorldModel.cameraX -= deltaX;
  menuPreviewWorldModel.cameraY -= deltaY;
  menuPreviewInertiaVelocityX = Math.max(
    -MENU_PREVIEW_MAX_FLICK_SPEED,
    Math.min(
      MENU_PREVIEW_MAX_FLICK_SPEED,
      menuPreviewInertiaVelocityX * (1 - MENU_PREVIEW_VELOCITY_BLEND) +
        instantVelocityX * MENU_PREVIEW_VELOCITY_BLEND
    ),
  );
  menuPreviewInertiaVelocityY = Math.max(
    -MENU_PREVIEW_MAX_FLICK_SPEED,
    Math.min(
      MENU_PREVIEW_MAX_FLICK_SPEED,
      menuPreviewInertiaVelocityY * (1 - MENU_PREVIEW_VELOCITY_BLEND) +
        instantVelocityY * MENU_PREVIEW_VELOCITY_BLEND
    ),
  );
  menuPreviewDragLastX = event.clientX;
  menuPreviewDragLastY = event.clientY;
  menuPreviewDragLastTime = event.timeStamp;
  event.preventDefault();
}

function endMenuPreviewDrag(event) {
  if (menuPreviewDragPointerId !== event.pointerId) {
    return;
  }

  menuPreviewDragPointerId = undefined;

  if (mainMenu.hasPointerCapture(event.pointerId)) {
    mainMenu.releasePointerCapture(event.pointerId);
  }
}

function resetMenuPreviewDragState(clearInertia) {
  if (
    typeof menuPreviewDragPointerId === 'number' &&
    mainMenu.hasPointerCapture(menuPreviewDragPointerId)
  ) {
    mainMenu.releasePointerCapture(menuPreviewDragPointerId);
  }

  menuPreviewDragPointerId = undefined;
  menuPreviewDragLastTime = 0;
  menuPreviewLastReconcileAt = 0;

  if (clearInertia) {
    menuPreviewInertiaVelocityX = 0;
    menuPreviewInertiaVelocityY = 0;
  }
}

function runMenuPreviewTick(deltaSeconds) {
  const dragActive = typeof menuPreviewDragPointerId === 'number';

  if (!dragActive) {
    menuPreviewWorldModel.cameraX +=
      (MENU_PREVIEW_CAMERA_SPEED_X + menuPreviewInertiaVelocityX) * deltaSeconds;
    menuPreviewWorldModel.cameraY +=
      (MENU_PREVIEW_CAMERA_SPEED_Y + menuPreviewInertiaVelocityY) * deltaSeconds;
    const dampingFactor = Math.exp(-MENU_PREVIEW_INERTIA_DAMPING * deltaSeconds);
    menuPreviewInertiaVelocityX *= dampingFactor;
    menuPreviewInertiaVelocityY *= dampingFactor;

    if (Math.abs(menuPreviewInertiaVelocityX) < MENU_PREVIEW_VELOCITY_DEADZONE) {
      menuPreviewInertiaVelocityX = 0;
    }

    if (Math.abs(menuPreviewInertiaVelocityY) < MENU_PREVIEW_VELOCITY_DEADZONE) {
      menuPreviewInertiaVelocityY = 0;
    }
  }

  const nowMs = Date.now();

  if (
    menuPreviewWorldModel.ownedWorld.size > 0 &&
    nowMs - menuPreviewLastReconcileAt < MENU_PREVIEW_RECONCILE_INTERVAL_MS
  ) {
    return;
  }

  menuPreviewLastReconcileAt = nowMs;
  reconcileOwnedWorld(
    menuPreviewWorldModel,
    'survivor',
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    nowMs
  );
}

function tick(now) {
  const elapsedMilliseconds = Math.max(0, now - lastFrameAt);
  const deltaMilliseconds = Math.min(elapsedMilliseconds, 50);
  lastFrameAt = now;
  const deltaSeconds = deltaMilliseconds / 1000;

  if (settingsDialog.open) {
    requestAnimationFrame(tick);
    return;
  }

  if (gameState === GAME_STATE_IN_GAME) {
    if (!isPaused && activeRole === 'survivor') {
      survivedMilliseconds += elapsedMilliseconds;
      updateSurvivalTimeHud(survivalTimeValue, survivedMilliseconds);
      runSurvivorTick(deltaSeconds);
    } else if (!isPaused && activeRole === 'zombie') {
      runZombieTick(deltaSeconds);
    }

    renderFrame();
  } else if (gameState === GAME_STATE_MAIN_MENU || gameState === GAME_STATE_ZOMBIE_LOBBY) {
    runMenuPreviewTick(deltaSeconds);
    renderMenuPreviewFrame();
  }

  requestAnimationFrame(tick);
}

survivorButton.addEventListener('click', async () => {
  clearMenuStatus();
  let response;

  try {
    response = await fetch('/api/rooms', { method: 'POST' });
  } catch {
    showError('Could not reach the server');
    return;
  }

  if (!response.ok) {
    showError('Could not start a new game');
    return;
  }

  const room = await response.json();
  activeJoinCode = room.joinCode;
  survivorToken = room.survivorToken;
  roomCodeValue.textContent = room.joinCode;
  connectRoom(room.joinCode, 'survivor', survivorToken);
});

zombieButton.addEventListener('click', () => {
  clearMenuStatus();
  joinCodeInput.value = '';
  showZombieLobby();
});

zombieBackButton.addEventListener('click', showMainMenu);

gameOverBackButton.addEventListener('click', () => {
  const socket = activeSocket;
  clearMenuStatus();
  resetSession();
  showMainMenu();

  if (socket) {
    socket.close();
  }
});

joinCodeInput.addEventListener('input', () => {
  joinCodeInput.value = joinCodeInput.value.replace(/\D/g, '').slice(0, 6);
  joinCodeInput.setCustomValidity('');
});

joinButton.addEventListener('click', async () => {
  await joinZombieRoom(joinCodeInput.value, true);
});

copyCodeButton.addEventListener('click', async () => {
  await roomCodeUi.copyJoinCode(activeJoinCode);
});

shareLinkButton.addEventListener('click', async () => {
  await roomCodeUi.copyShareLink(activeJoinCode);
});

mainMenu.addEventListener('pointerdown', beginMenuPreviewDrag);
mainMenu.addEventListener('pointermove', updateMenuPreviewDrag);
mainMenu.addEventListener('pointerup', endMenuPreviewDrag);
mainMenu.addEventListener('pointercancel', endMenuPreviewDrag);
mainMenu.addEventListener('lostpointercapture', endMenuPreviewDrag);

pauseToggleButton.addEventListener('click', () => {
  toggleHostPause();
});

pauseResumeButton.addEventListener('click', () => {
  if (activeRole !== 'survivor') {
    return;
  }

  if (!isPaused) {
    return;
  }

  toggleHostPause();
});

if (pauseResyncButton) {
  pauseResyncButton.addEventListener('click', () => {
    if (gameState !== GAME_STATE_IN_GAME || !isPaused || activeRole !== 'survivor') {
      return;
    }

    if (!sendRuntimeConfigState()) {
      showError('Could not resync client config');
      return;
    }

    sendWorldSync(true);
    sendSurvivorState(true);
    sendEntities(true);
    sendZombieSelfStates(true);
    showGameToast('Clients and config resynced.', 'info', 3200);
  });
}

if (pauseLeaveButton) {
  pauseLeaveButton.addEventListener('click', () => {
    if (gameState !== GAME_STATE_IN_GAME || !isPaused) {
      return;
    }

    if (!pauseLeaveConfirmArmed) {
      pauseLeaveConfirmArmed = true;
      updatePauseLeaveButtonUi();
      pauseLeaveConfirmResetTimeout = setTimeout(() => {
        resetPauseLeaveConfirmation();
        updatePauseLeaveButtonUi();
      }, 2500);
      return;
    }

    leaveToMainMenu();
  });
}

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  renderer.renderFallback();
});

canvas.addEventListener('webglcontextrestored', renderCurrentFrame);

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape') {
    if (event.repeat) {
      return;
    }

    if (gameState === GAME_STATE_IN_GAME && activeRole === 'survivor') {
      event.preventDefault();
      toggleHostPause();
    }

    return;
  }

  if (event.code === POWERUP_ACTIVATION_KEY) {
    if (gameState !== GAME_STATE_IN_GAME || activeRole !== 'survivor' || isPaused) {
      return;
    }

    event.preventDefault();

    if (event.repeat) {
      return;
    }

    activateHeldPowerUp();
  }
});

window.addEventListener('wheel', (event) => {
  if (gameState !== GAME_STATE_MAIN_MENU) {
    return;
  }

  if (mainMenu.hidden) {
    return;
  }

  if (!Number.isFinite(event.deltaY) || event.deltaY === 0) {
    return;
  }

  mainMenu.scrollTop += event.deltaY;
  event.preventDefault();
}, { passive: false });

window.addEventListener('blur', () => {
  if (gameState !== GAME_STATE_IN_GAME) {
    return;
  }

  if (activeRole !== 'survivor') {
    return;
  }

  if (isPaused) {
    return;
  }

  setPauseState(true, 'focus');
  sendPauseState(true, 'focus');
});

window.addEventListener('resize', () => {
  renderCurrentFrame();
  reconcileOwnedWorld(
    worldModel,
    activeRole,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    Date.now()
  );
  sendWorldSync(true);
});

applyGameState();
renderCurrentFrame();
initializeFeedbackWidgetLoadingState();
attemptZombieAutoJoinFromUrl();
requestAnimationFrame(tick);

if (userSettingsLoadError) {
  showMenuStatus(userSettingsLoadError.message);
}
