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
  SURVIVOR_CONTACT_TILE_FRACTION,
  SURVIVOR_INVULNERABILITY_MS,
  SURVIVOR_MAX_HEARTS,
  SURVIVOR_SPEED_BOOST_MULTIPLIER,
  ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS,
  ZOMBIE_MOVEMENT_SPEED,
  ZOMBIE_SLOW_MULTIPLIER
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
const powerUpsHud = document.querySelector('#powerups');
const powerUpSlots = Array.from(document.querySelectorAll('.powerup-slot'));
const effectsHud = document.querySelector('#effects');
const effectTimers = Array.from(
  document.querySelectorAll('#effects .effect-timer')
);
const gameOverPanel = document.querySelector('#game-over');
const gameOverTitle = document.querySelector('#game-over-title');
const gameOverSubtitle = document.querySelector('#game-over-subtitle');
const gameOverBackButton = document.querySelector('#game-over-back');
const pauseOverlay = document.querySelector('#pause-overlay');
const pauseTitle = document.querySelector('#pause-title');
const pauseSubtitle = document.querySelector('#pause-subtitle');
const pauseResumeButton = document.querySelector('#pause-resume-button');
const pauseToggleButton = document.querySelector('#pause-toggle-button');
const gameShell = document.querySelector('.game-shell');
const renderer = createRenderer(canvas);
const worldModel = createWorldModel();
const input = createInputController();
const zombieManager = createZombieManager();
const powerUpManager = createPowerUpManager();
const localZombie = createLocalZombie();
const remoteSmoother = createRemoteEntitySmoother();

let activeSocket;
let activeJoinCode; // can we delete this?
let activeRole;
let survivorToken;
let assignedZombieId;
let gameState = GAME_STATE_MAIN_MENU;
let isPaused = false;
let pauseReason = 'manual';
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
let lastFrameAt = performance.now();
let lastSurvivorStateSyncAt = 0;
let lastSentSurvivorX = 0;
let lastSentSurvivorY = 0;
let lastEntitiesSyncAt = 0;
let lastZombieSelfStateSyncAt = 0;
let nextZombieInputSequence = 0;
let zombieInputStepAccumulatorSeconds = 0;
let roomCodeLabelResetTimeout;
let survivorSpeedDirectionX = 0;
let survivorSpeedDirectionY = 0;
let remoteSurvivorLastX;
let remoteSurvivorLastY;
let remoteSurvivorDirectionX = 0;
let remoteSurvivorDirectionY = 0;

const POWERUP_SLOT_ICONS = {
  pushback: '↔',
  slow: '❄',
  speed: '⚡',
  shield: '🛡'
};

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

function setPauseState(paused, reason) {
  if (gameState !== GAME_STATE_IN_GAME) {
    return;
  }

  isPaused = paused;
  pauseReason = reason === 'focus' ? 'focus' : 'manual';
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

function updateHeartsDisplay(hearts) {
  heartElements.forEach((heartElement, index) => {
    if (index < hearts) {
      heartElement.classList.remove('heart-lost');
      return;
    }

    heartElement.classList.add('heart-lost');
  });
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

function renderInventorySlots(slotTypes) {
  powerUpSlots.forEach((slot, index) => {
    const type = slotTypes[index] || '';
    slot.dataset.type = type;
    slot.textContent = POWERUP_SLOT_ICONS[type] || '';
  });
}

function updateEffectsHud(now) {
  const activeEffects = powerUpManager.getActiveEffects(now);

  effectTimers.forEach((timer) => {
    const active = activeEffects.find(
      (effect) => effect.type === timer.dataset.effect
    );

    if (!active) {
      timer.hidden = true;
      return;
    }

    timer.hidden = false;
    const fill = timer.querySelector('.effect-bar-fill');
    fill.style.width = `${Math.max(0, Math.min(1, active.remainingFraction)) * 100}%`;
  });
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

  renderInventorySlots(powerUpManager.getInventoryTypes());
  updateEffectsHud(now);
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
    const distance = Math.hypot(
      zombie.x - survivorWorldX,
      zombie.y - survivorWorldY
    );

    if (distance > contactDistance) {
      continue;
    }

    survivorHearts -= 1;
    survivorInvulnerableUntil = now + SURVIVOR_INVULNERABILITY_MS;
    updateHeartsDisplay(survivorHearts);
    sendHealth();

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

function enterGame() {
  gameState = GAME_STATE_IN_GAME;
  applyGameState();
  renderFrame();
}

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

    if (message.type === 'roomJoined') {
      activeRole = message.role;
      assignedZombieId = message.assignedId;
      isPaused = false;
      pauseReason = 'manual';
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
      survivorHearts = SURVIVOR_MAX_HEARTS;
      survivorSpeedActive = false;
      survivorShieldActive = false;
      updateHeartsDisplay(SURVIVOR_MAX_HEARTS);
      renderInventorySlots([]);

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
      sendSurvivorState(true);
      sendZombieSelfStates(true);
      return;
    }

    if (message.type === 'pauseState') {
      setPauseState(message.paused === true, message.reason);
      return;
    }

    if (message.type === 'worldState') {
      applyWorldState(worldModel, message);
      renderFrame();
      return;
    }

    if (message.type === 'survivorState') {
      remoteSmoother.setSurvivor(message.survivorX, message.survivorY);
      return;
    }

    if (message.type === 'entityState') {
      if (activeRole === 'zombie') {
        remoteSmoother.syncZombies(message.entities, assignedZombieId);
        zombieSlowActive = message.slowActive === true;
        survivorSpeedActive = message.speedActive === true;
        survivorShieldActive = message.shieldActive === true;
        applyRemotePushbackPulse(message.pushbackPulseSequence);
      }

      return;
    }

    if (message.type === 'zombieSelfState') {
      if (activeRole === 'zombie') {
        zombieSlowActive = message.slowActive === true;
        survivorSpeedActive = message.speedActive === true;
        survivorShieldActive = message.shieldActive === true;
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

      return;
    }

    if (message.type === 'healthState') {
      if (activeRole === 'zombie') {
        updateHeartsDisplay(message.hearts);
      }

      return;
    }

    if (message.type === 'inventoryState') {
      if (activeRole === 'zombie') {
        renderInventorySlots(message.slots);
      }

      return;
    }

    if (message.type === 'gameOver') {
      if (activeRole === 'zombie') {
        showGameOver('won');
      }

      return;
    }

    if (message.type === 'zombieJoined') {
      if (activeRole === 'survivor') {
        zombieManager.spawn(
          message.zombieId,
          worldModel,
          survivorWorldX,
          survivorWorldY,
          renderer.getCanvasWidth(),
          renderer.getCanvasHeight()
        );
        sendEntities(true);
        sendZombieSelfStates(true);
        sendHealth();
        sendInventory();
      }

      return;
    }

    if (message.type === 'zombieLeft') {
      if (activeRole === 'survivor') {
        zombieManager.remove(message.zombieId);
        sendEntities(true);
      }

      return;
    }

    if (message.type === 'zombieInput') {
      if (activeRole === 'survivor') {
        zombieManager.setInput(
          message.zombieId,
          message.inputX,
          message.inputY,
          message.inputSequence
        );
      }
    }
  });

  activeSocket.addEventListener('close', (event) => {
    activeSocket = undefined;

    if (gameState === GAME_STATE_GAME_OVER) {
      return;
    }

    const wasInGame = gameState === GAME_STATE_IN_GAME;
    resetSession();
    showMainMenu();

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
  const isPausedGame = isInGame && isPaused;
  mainMenu.hidden = !isMainMenu;
  zombieLobby.hidden = !isZombieLobby;
  canvas.hidden = !(isInGame || isGameOver);
  roomCodeHud.hidden = !(isInGame && activeRole === 'survivor');
  heartsHud.hidden = !isInGame;
  powerUpsHud.hidden = !isInGame;
  effectsHud.hidden = !(isInGame && activeRole === 'survivor');
  gameOverPanel.hidden = !isGameOver;
  pauseOverlay.hidden = !isPausedGame;
  pauseResumeButton.hidden = !(isPausedGame && activeRole === 'survivor');
  pauseToggleButton.hidden = !(isInGame && activeRole === 'survivor');

  if (isPausedGame) {
    pauseTitle.textContent = 'Paused';

    if (activeRole === 'survivor') {
      if (pauseReason === 'focus') {
        pauseSubtitle.textContent = 'Press Resume or Esc to continue';
      } else {
        pauseSubtitle.textContent = 'Press Resume or Esc to continue';
      }
    } else {
      pauseSubtitle.textContent = 'Waiting for host to resume the game.';
    }
  }

  if (isPausedGame) {
    pauseToggleButton.textContent = '▶';
    pauseToggleButton.setAttribute('aria-label', 'Resume game');
    pauseToggleButton.title = 'Resume game';
  } else {
    pauseToggleButton.textContent = '⏸';
    pauseToggleButton.setAttribute('aria-label', 'Pause game');
    pauseToggleButton.title = 'Pause game';
  }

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

function isValidJoinCode(joinCode) {
  return /^\d{6}$/.test(joinCode);
}

function setRoomCodeLabelText(text) {
  if (!roomCodeLabel) {
    return;
  }

  if (roomCodeLabelResetTimeout) {
    clearTimeout(roomCodeLabelResetTimeout);
  }

  roomCodeLabel.textContent = text;

  roomCodeLabelResetTimeout = setTimeout(() => {
    roomCodeLabel.textContent = 'Join Code';
    roomCodeLabelResetTimeout = undefined;
  }, 1400);
}

function getCurrentJoinCode() {
  if (isValidJoinCode(activeJoinCode)) {
    return activeJoinCode;
  }

  const parsedValue = roomCodeValue.textContent.replace(/\D/g, '');

  if (isValidJoinCode(parsedValue)) {
    return parsedValue;
  }

  return null;
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to execCommand below.
    }
  }

  const copyTarget = document.createElement('textarea');
  copyTarget.value = text;
  copyTarget.setAttribute('readonly', 'readonly');
  copyTarget.style.position = 'absolute';
  copyTarget.style.left = '-9999px';
  document.body.append(copyTarget);
  copyTarget.select();
  const copied = document.execCommand('copy');
  copyTarget.remove();
  return copied;
}

function createZombieShareLink(joinCode) {
  const shareUrl = new URL(window.location.href);
  shareUrl.searchParams.set('role', 'zombie');
  shareUrl.searchParams.set('join', joinCode);
  return shareUrl.toString();
}

async function joinZombieRoom(joinCode, reportThroughInput) {
  if (!isValidJoinCode(joinCode)) {
    if (reportThroughInput) {
      joinCodeInput.setCustomValidity('Enter a six-digit join code');
      joinCodeInput.reportValidity();
    } else {
      showMenuStatus('Invalid join link');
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
      showMenuStatus('Could not reach the server');
    }

    return false;
  }

  if (!response.ok) {
    if (reportThroughInput) {
      joinCodeInput.setCustomValidity('Room not found');
      joinCodeInput.reportValidity();
    } else {
      showMenuStatus('Room not found');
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
  nextZombieInputSequence = 0;
  zombieInputStepAccumulatorSeconds = 0;
  zombieManager.clear();
  powerUpManager.clear();
  localZombie.reset();
  remoteSmoother.reset();
  renderInventorySlots([]);
  updateEffectsHud(Date.now());
  resetWorldModel(worldModel);

  if (roomCodeLabelResetTimeout) {
    clearTimeout(roomCodeLabelResetTimeout);
    roomCodeLabelResetTimeout = undefined;
  }

  if (roomCodeLabel) {
    roomCodeLabel.textContent = 'Join Code';
  }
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

function tick(now) {
  const deltaMilliseconds = Math.min(now - lastFrameAt, 50);
  lastFrameAt = now;
  const deltaSeconds = deltaMilliseconds / 1000;

  if (gameState === GAME_STATE_IN_GAME) {
    if (!isPaused && activeRole === 'survivor') {
      const nowMs = Date.now();
      survivorShieldActive = powerUpManager.isEffectActive(POWERUP_TYPE_SHIELD, nowMs);
      moveSurvivor(deltaSeconds, nowMs);
      reconcileOwnedWorld(
        worldModel,
        activeRole,
        renderer.getCanvasWidth(),
        renderer.getCanvasHeight(),
        nowMs
      );
      zombieManager.relocateOutsideLoadedWorld(
        worldModel,
        survivorWorldX,
        survivorWorldY,
        renderer.getCanvasWidth(),
        renderer.getCanvasHeight()
      );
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
        renderInventorySlots(powerUpManager.getInventoryTypes());
        sendInventory();
      }

      updateEffectsHud(nowMs);
      sendWorldSync(false);
      sendSurvivorState(false);
      sendEntities(false);
      sendZombieSelfStates(false);
    } else if (!isPaused && activeRole === 'zombie') {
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

    renderFrame();
  }

  requestAnimationFrame(tick);
}

survivorButton.addEventListener('click', async () => {
  clearMenuStatus();
  let response;

  try {
    response = await fetch('/api/rooms', { method: 'POST' });
  } catch {
    showMenuStatus('Could not reach the server');
    return;
  }

  if (!response.ok) {
    showMenuStatus('Could not start a new game');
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
  const joinCode = getCurrentJoinCode();

  if (!joinCode) {
    setRoomCodeLabelText('Code unavailable');
    return;
  }

  const copied = await copyTextToClipboard(joinCode);

  if (!copied) {
    setRoomCodeLabelText('Copy failed');
    return;
  }

  setRoomCodeLabelText('Code copied');
});

shareLinkButton.addEventListener('click', async () => {
  const joinCode = getCurrentJoinCode();

  if (!joinCode) {
    setRoomCodeLabelText('Code unavailable');
    return;
  }

  const shareLink = createZombieShareLink(joinCode);
  const copied = await copyTextToClipboard(shareLink);

  if (!copied) {
    setRoomCodeLabelText('Share failed');
    return;
  }

  setRoomCodeLabelText('Share copied');
});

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

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  renderer.renderFallback();
});

canvas.addEventListener('webglcontextrestored', renderFrame);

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
  renderFrame();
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
renderFrame();
attemptZombieAutoJoinFromUrl();
requestAnimationFrame(tick);
