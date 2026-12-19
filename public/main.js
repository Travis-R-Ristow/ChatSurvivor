import {
  GAME_STATE_MAIN_MENU,
  GAME_STATE_ZOMBIE_LOBBY,
  GAME_STATE_IN_GAME,
  GAME_STATE_GAME_OVER,
  MOVABLE_ZONE_FRACTION,
  MOVEMENT_SPEED,
  NETWORK_BROADCAST_INTERVAL_MS,
  POWERUP_ACTIVATION_KEY,
  POWERUP_PUSHBACK_DISTANCE,
  POWERUP_PUSHBACK_RADIUS,
  POWERUP_SLOW_RADIUS,
  POWERUP_TYPE_PUSHBACK,
  POWERUP_TYPE_SLOW,
  POWERUP_TYPE_SPEED,
  SURVIVOR_CONTACT_TILE_FRACTION,
  SURVIVOR_INVULNERABILITY_MS,
  SURVIVOR_MAX_HEARTS,
  SURVIVOR_SPEED_BOOST_MULTIPLIER,
  ZOMBIE_MOVEMENT_SPEED,
  ZOMBIE_SLOW_MULTIPLIER,
} from "./game/constants.js";
import {
  createWorldModel,
  reconcileOwnedWorld,
  createWorldSyncPayload,
  applyWorldState,
  resetWorldModel,
  moveWithCollision,
  findOpenTileCenter,
} from "./game/world.js";
import { createInputController } from "./game/input.js";
import { createRenderer } from "./game/renderer.js";
import { createZombieManager } from "./game/zombies.js";
import { createPowerUpManager } from "./game/powerups.js";
import { createLocalZombie } from "./game/local-zombie.js";
import { createRemoteEntitySmoother } from "./game/remote-entities.js";

const canvas = document.querySelector("#game");
const mainMenu = document.querySelector("#main-menu");
const zombieLobby = document.querySelector("#zombie-lobby");
const survivorButton = document.querySelector("#survivor-button");
const zombieButton = document.querySelector("#zombie-button");
const zombieBackButton = document.querySelector("#zombie-back-button");
const joinButton = document.querySelector("#join-button");
const joinCodeInput = document.querySelector("#join-code-input");
const menuStatus = document.querySelector("#menu-status");
const roomCodeHud = document.querySelector("#room-code");
const roomCodeValue = document.querySelector("#room-code-value");
const heartsHud = document.querySelector("#hearts");
const heartElements = Array.from(document.querySelectorAll(".heart"));
const powerUpsHud = document.querySelector("#powerups");
const powerUpSlots = Array.from(document.querySelectorAll(".powerup-slot"));
const effectsHud = document.querySelector("#effects");
const effectTimers = Array.from(document.querySelectorAll("#effects .effect-timer"));
const gameOverPanel = document.querySelector("#game-over");
const gameOverTitle = document.querySelector("#game-over-title");
const gameOverSubtitle = document.querySelector("#game-over-subtitle");
const gameOverBackButton = document.querySelector("#game-over-back");
const gameShell = document.querySelector(".game-shell");
const renderer = createRenderer(canvas);
const worldModel = createWorldModel();
const input = createInputController();
const zombieManager = createZombieManager();
const powerUpManager = createPowerUpManager();
const localZombie = createLocalZombie();
const remoteSmoother = createRemoteEntitySmoother();

let activeSocket;
let activeJoinCode;
let activeRole;
let survivorToken;
let assignedZombieId;
let gameState = GAME_STATE_MAIN_MENU;
let survivorWorldX = 0;
let survivorWorldY = 0;
let survivorHearts = SURVIVOR_MAX_HEARTS;
let zombieSlowActive = false;
let survivorInvulnerableUntil = 0;
let lastFrameAt = performance.now();
let lastSurvivorStateSyncAt = 0;
let lastSentSurvivorX = 0;
let lastSentSurvivorY = 0;
let lastEntitiesSyncAt = 0;
let lastSentInputX = 0;
let lastSentInputY = 0;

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
    Date.now(),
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

  if (activeRole !== "survivor") {
    return;
  }

  const now = Date.now();
  const survivorX = survivorWorldX;
  const survivorY = survivorWorldY;
  const hasMoved = survivorX !== lastSentSurvivorX || survivorY !== lastSentSurvivorY;

  if (!force && !hasMoved) {
    return;
  }

  if (!force && now - lastSurvivorStateSyncAt < NETWORK_BROADCAST_INTERVAL_MS) {
    return;
  }

  activeSocket.send(JSON.stringify({
    type: "syncSurvivorState",
    survivorX,
    survivorY,
  }));
  lastSurvivorStateSyncAt = now;
  lastSentSurvivorX = survivorX;
  lastSentSurvivorY = survivorY;
}

function sendEntities(force) {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== "survivor") {
    return;
  }

  const now = Date.now();

  if (!force && now - lastEntitiesSyncAt < NETWORK_BROADCAST_INTERVAL_MS) {
    return;
  }

  if (!force && !zombieManager.hasZombies()) {
    return;
  }

  activeSocket.send(JSON.stringify({
    type: "syncEntities",
    entities: zombieManager.snapshot(),
    slowActive: powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, now),
  }));
  lastEntitiesSyncAt = now;
}

function sendZombieInput() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== "zombie") {
    return;
  }

  const direction = input.getDirectionAxis();

  if (direction.x === lastSentInputX && direction.y === lastSentInputY) {
    return;
  }

  activeSocket.send(JSON.stringify({
    type: "zombieInput",
    inputX: direction.x,
    inputY: direction.y,
  }));
  lastSentInputX = direction.x;
  lastSentInputY = direction.y;
}

function sendHealth() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== "survivor") {
    return;
  }

  activeSocket.send(JSON.stringify({
    type: "syncHealth",
    hearts: survivorHearts,
  }));
}

function updateHeartsDisplay(hearts) {
  heartElements.forEach((heartElement, index) => {
    if (index < hearts) {
      heartElement.classList.remove("heart-lost");
      return;
    }

    heartElement.classList.add("heart-lost");
  });
}

function sendInventory() {
  if (!activeSocket || activeSocket.readyState !== WebSocket.OPEN) {
    return;
  }

  if (activeRole !== "survivor") {
    return;
  }

  activeSocket.send(JSON.stringify({
    type: "syncInventory",
    slots: powerUpManager.getInventoryTypes(),
  }));
}

function renderInventorySlots(slotTypes) {
  powerUpSlots.forEach((slot, index) => {
    slot.dataset.type = slotTypes[index] || "";
  });
}

function updateEffectsHud(now) {
  const activeEffects = powerUpManager.getActiveEffects(now);

  effectTimers.forEach((timer) => {
    const active = activeEffects.find((effect) => effect.type === timer.dataset.effect);

    if (!active) {
      timer.hidden = true;
      return;
    }

    timer.hidden = false;
    const fill = timer.querySelector(".effect-bar-fill");
    fill.style.width = `${Math.max(0, Math.min(1, active.remainingFraction)) * 100}%`;
  });
}

function activateHeldPowerUp() {
  if (activeRole !== "survivor") {
    return;
  }

  const now = Date.now();
  const activatedType = powerUpManager.activate(now);

  if (!activatedType) {
    return;
  }

  if (activatedType === POWERUP_TYPE_PUSHBACK) {
    zombieManager.pushAwayFrom(
      worldModel,
      survivorWorldX,
      survivorWorldY,
      POWERUP_PUSHBACK_RADIUS,
      POWERUP_PUSHBACK_DISTANCE,
    );
    sendEntities(true);
  }

  renderInventorySlots(powerUpManager.getInventoryTypes());
  updateEffectsHud(now);
  sendInventory();
}

function applyZombieContact(now) {
  if (survivorHearts <= 0 || now < survivorInvulnerableUntil) {
    return;
  }

  const contactDistance = worldModel.tileSize * SURVIVOR_CONTACT_TILE_FRACTION;

  for (const zombie of zombieManager.snapshot()) {
    const distance = Math.hypot(zombie.x - survivorWorldX, zombie.y - survivorWorldY);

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
    activeSocket.send(JSON.stringify({ type: "gameOver" }));
  }

  showGameOver("died");
}

function showGameOver(outcome) {
  if (outcome === "won") {
    gameOverTitle.textContent = "You Win!";
    gameOverSubtitle.textContent = "\u{1F389} The survivor fell. \u{1F389}";
  } else {
    gameOverTitle.textContent = "You Died";
    gameOverSubtitle.textContent = "The zombies got you.";
  }

  gameState = GAME_STATE_GAME_OVER;
  applyGameState();
}

function buildEntities() {
  const entities = [];

  if (activeRole === "survivor") {
    entities.push({ worldX: survivorWorldX, worldY: survivorWorldY, kind: "survivor", isSelf: true });

    const groundPowerUp = powerUpManager.getGroundPowerUp();

    if (groundPowerUp) {
      entities.push({
        worldX: groundPowerUp.x,
        worldY: groundPowerUp.y,
        kind: "powerup",
        powerupType: groundPowerUp.type,
        isSelf: false,
      });
    }

    for (const zombie of zombieManager.snapshot()) {
      entities.push({ worldX: zombie.x, worldY: zombie.y, kind: "zombie", isSelf: false });
    }

    return entities;
  }

  const renderEntities = [];

  for (const entity of remoteSmoother.getRenderEntities()) {
    renderEntities.push({
      worldX: entity.worldX,
      worldY: entity.worldY,
      kind: entity.kind,
      isSelf: false,
    });
  }

  if (localZombie.isInitialized()) {
    const self = localZombie.getPosition();
    renderEntities.push({ worldX: self.x, worldY: self.y, kind: "zombie", isSelf: true });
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
    entities: buildEntities(),
  });
}

function enterGame() {
  gameState = GAME_STATE_IN_GAME;
  applyGameState();
  renderFrame();
}

function connectRoom(joinCode, role, survivorAuthToken) {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  activeSocket = new WebSocket(`${protocol}//${window.location.host}/ws`);
  activeJoinCode = joinCode;

  activeSocket.addEventListener("open", () => {
    const joinMessage = {
      type: "joinRoom",
      joinCode,
      role,
    };

    if (role === "survivor" && survivorAuthToken) {
      joinMessage.survivorToken = survivorAuthToken;
    }

    activeSocket.send(JSON.stringify(joinMessage));
  });

  activeSocket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);

    if (message.type === "roomJoined") {
      activeRole = message.role;
      assignedZombieId = message.assignedId;
      survivorHearts = SURVIVOR_MAX_HEARTS;
      updateHeartsDisplay(SURVIVOR_MAX_HEARTS);
      renderInventorySlots([]);

      if (activeRole === "zombie") {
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
        Date.now(),
      );

      if (activeRole === "survivor") {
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
          Date.now(),
        );
        powerUpManager.start(Date.now());
      }

      sendWorldSync(true);
      sendSurvivorState(true);
      sendZombieInput();
      return;
    }

    if (message.type === "worldState") {
      applyWorldState(worldModel, message);
      renderFrame();
      return;
    }

    if (message.type === "survivorState") {
      remoteSmoother.setSurvivor(message.survivorX, message.survivorY);
      return;
    }

    if (message.type === "entityState") {
      if (activeRole === "zombie") {
        remoteSmoother.syncZombies(message.entities, assignedZombieId);
        zombieSlowActive = message.slowActive === true;
        const ownAuthoritative = message.entities.find((zombie) => zombie.id === assignedZombieId);

        if (ownAuthoritative) {
          localZombie.reconcileAuthoritative(ownAuthoritative.x, ownAuthoritative.y);
        }
      }

      return;
    }

    if (message.type === "healthState") {
      if (activeRole === "zombie") {
        updateHeartsDisplay(message.hearts);
      }

      return;
    }

    if (message.type === "inventoryState") {
      if (activeRole === "zombie") {
        renderInventorySlots(message.slots);
      }

      return;
    }

    if (message.type === "gameOver") {
      if (activeRole === "zombie") {
        showGameOver("won");
      }

      return;
    }

    if (message.type === "zombieJoined") {
      if (activeRole === "survivor") {
        zombieManager.spawn(
          message.zombieId,
          worldModel,
          survivorWorldX,
          survivorWorldY,
          renderer.getCanvasWidth(),
          renderer.getCanvasHeight(),
        );
        sendEntities(true);
        sendHealth();
        sendInventory();
      }

      return;
    }

    if (message.type === "zombieLeft") {
      if (activeRole === "survivor") {
        zombieManager.remove(message.zombieId);
        sendEntities(true);
      }

      return;
    }

    if (message.type === "zombieInput") {
      if (activeRole === "survivor") {
        zombieManager.setInput(message.zombieId, message.inputX, message.inputY);
      }
    }
  });

  activeSocket.addEventListener("close", (event) => {
    activeSocket = undefined;

    if (gameState === GAME_STATE_GAME_OVER) {
      return;
    }

    const wasInGame = gameState === GAME_STATE_IN_GAME;
    resetSession();
    showMainMenu();

    if (wasInGame) {
      showMenuStatus(event.reason || "Disconnected from the room");
    }
  });
}

function applyGameState() {
  const isMainMenu = gameState === GAME_STATE_MAIN_MENU;
  const isZombieLobby = gameState === GAME_STATE_ZOMBIE_LOBBY;
  const isInGame = gameState === GAME_STATE_IN_GAME;
  const isGameOver = gameState === GAME_STATE_GAME_OVER;
  mainMenu.hidden = !isMainMenu;
  zombieLobby.hidden = !isZombieLobby;
  canvas.hidden = !(isInGame || isGameOver);
  roomCodeHud.hidden = !(isInGame && activeRole === "survivor");
  heartsHud.hidden = !isInGame;
  powerUpsHud.hidden = !isInGame;
  effectsHud.hidden = !(isInGame && activeRole === "survivor");
  gameOverPanel.hidden = !isGameOver;

  if (isInGame || isGameOver) {
    gameShell.classList.add("game-active");
    return;
  }

  gameShell.classList.remove("game-active");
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
  menuStatus.textContent = "";
  menuStatus.hidden = true;
}

function resetSession() {
  activeRole = undefined;
  activeJoinCode = undefined;
  survivorToken = undefined;
  assignedZombieId = undefined;
  survivorWorldX = 0;
  survivorWorldY = 0;
  survivorHearts = SURVIVOR_MAX_HEARTS;
  survivorInvulnerableUntil = 0;
  zombieSlowActive = false;
  lastSurvivorStateSyncAt = 0;
  lastSentSurvivorX = 0;
  lastSentSurvivorY = 0;
  lastEntitiesSyncAt = 0;
  lastSentInputX = 0;
  lastSentInputY = 0;
  zombieManager.clear();
  powerUpManager.clear();
  localZombie.reset();
  remoteSmoother.reset();
  renderInventorySlots([]);
  updateEffectsHud(Date.now());
  resetWorldModel(worldModel);
}

function moveSurvivor(deltaSeconds, now) {
  const movement = input.getMovementAxis();

  if (movement.x !== 0 || movement.y !== 0) {
    const speed = MOVEMENT_SPEED * (powerUpManager.isEffectActive(POWERUP_TYPE_SPEED, now) ? SURVIVOR_SPEED_BOOST_MULTIPLIER : 1);
    const deltaX = movement.x * speed * deltaSeconds;
    const deltaY = movement.y * speed * deltaSeconds;
    const moved = moveWithCollision(worldModel, survivorWorldX, survivorWorldY, deltaX, deltaY);
    survivorWorldX = moved.x;
    survivorWorldY = moved.y;
  }

  updateSurvivorCamera();
}

function applyCameraDeadzone(targetX, targetY) {
  const zoneHalfWidth = renderer.getCanvasWidth() * MOVABLE_ZONE_FRACTION * 0.5;
  const zoneHalfHeight = renderer.getCanvasHeight() * MOVABLE_ZONE_FRACTION * 0.5;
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
  const distanceToSurvivor = Math.hypot(self.x - survivor.x, self.y - survivor.y);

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
    if (activeRole === "survivor") {
      const nowMs = Date.now();
      moveSurvivor(deltaSeconds, nowMs);
      reconcileOwnedWorld(
        worldModel,
        activeRole,
        renderer.getCanvasWidth(),
        renderer.getCanvasHeight(),
        nowMs,
      );
      zombieManager.integrate(
        worldModel,
        deltaSeconds,
        survivorWorldX,
        survivorWorldY,
        powerUpManager.isEffectActive(POWERUP_TYPE_SLOW, nowMs),
      );
      applyZombieContact(nowMs);

      const inventoryChanged = powerUpManager.update(
        nowMs,
        worldModel,
        survivorWorldX,
        survivorWorldY,
        renderer.getCanvasWidth(),
        renderer.getCanvasHeight(),
      );

      if (inventoryChanged) {
        renderInventorySlots(powerUpManager.getInventoryTypes());
        sendInventory();
      }

      updateEffectsHud(nowMs);
      sendWorldSync(false);
      sendSurvivorState(false);
      sendEntities(false);
    } else if (activeRole === "zombie") {
      sendZombieInput();
      const direction = input.getDirectionAxis();
      localZombie.move(worldModel, direction.x, direction.y, resolveZombieSpeed(), deltaSeconds);
      remoteSmoother.advance(deltaSeconds);
      updateZombieCamera();
    }

    renderFrame();
  }

  requestAnimationFrame(tick);
}

survivorButton.addEventListener("click", async () => {
  clearMenuStatus();
  let response;

  try {
    response = await fetch("/api/rooms", { method: "POST" });
  } catch {
    showMenuStatus("Could not reach the server");
    return;
  }

  if (!response.ok) {
    showMenuStatus("Could not start a new game");
    return;
  }

  const room = await response.json();
  activeJoinCode = room.joinCode;
  survivorToken = room.survivorToken;
  roomCodeValue.textContent = room.joinCode;
  connectRoom(room.joinCode, "survivor", survivorToken);
});

zombieButton.addEventListener("click", () => {
  clearMenuStatus();
  joinCodeInput.value = "";
  showZombieLobby();
});

zombieBackButton.addEventListener("click", showMainMenu);

gameOverBackButton.addEventListener("click", () => {
  const socket = activeSocket;
  clearMenuStatus();
  resetSession();
  showMainMenu();

  if (socket) {
    socket.close();
  }
});

joinCodeInput.addEventListener("input", () => {
  joinCodeInput.value = joinCodeInput.value.replace(/\D/g, "").slice(0, 6);
  joinCodeInput.setCustomValidity("");
});

joinButton.addEventListener("click", async () => {
  if (joinCodeInput.value.length !== 6) {
    joinCodeInput.setCustomValidity("Enter a six-digit join code");
    joinCodeInput.reportValidity();
    return;
  }

  joinCodeInput.setCustomValidity("");
  let response;

  try {
    response = await fetch(`/api/rooms/${joinCodeInput.value}`);
  } catch {
    joinCodeInput.setCustomValidity("Could not reach the server");
    joinCodeInput.reportValidity();
    return;
  }

  if (!response.ok) {
    joinCodeInput.setCustomValidity("Room not found");
    joinCodeInput.reportValidity();
    return;
  }

  const room = await response.json();
  connectRoom(room.joinCode, "zombie");
});

canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  renderer.renderFallback();
});

canvas.addEventListener("webglcontextrestored", renderFrame);

window.addEventListener("keydown", (event) => {
  if (event.code !== POWERUP_ACTIVATION_KEY) {
    return;
  }

  if (gameState !== GAME_STATE_IN_GAME || activeRole !== "survivor") {
    return;
  }

  event.preventDefault();

  if (event.repeat) {
    return;
  }

  activateHeldPowerUp();
});

window.addEventListener("resize", () => {
  renderFrame();
  reconcileOwnedWorld(
    worldModel,
    activeRole,
    renderer.getCanvasWidth(),
    renderer.getCanvasHeight(),
    Date.now(),
  );
  sendWorldSync(true);
});

applyGameState();
renderFrame();
requestAnimationFrame(tick);
