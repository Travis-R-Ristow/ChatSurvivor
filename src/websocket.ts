import { WebSocket, WebSocketServer, type RawData } from "ws";
import {
  deleteRoom,
  findRoom,
  getChunkKey,
  markPlayerJoined,
  markPlayerLeft,
  type PlayerRole,
  type Room,
  type WorldChunk,
} from "./rooms.js";

type JoinRequest = {
  type: "joinRoom";
  joinCode: string;
  role: PlayerRole;
  survivorToken?: string;
};

type ChunkCoordinate = {
  chunkX: number;
  chunkY: number;
};

type SyncWorldStateRequest = {
  type: "syncWorldState";
  viewportWidth: number;
  viewportHeight: number;
  chunkSize: number;
  chunkGridSize: number;
  tileSize: number;
  upsertChunks: WorldChunk[];
  removeChunks: ChunkCoordinate[];
};

type SyncSurvivorStateRequest = {
  type: "syncSurvivorState";
  survivorX: number;
  survivorY: number;
};

type ZombieEntity = {
  id: string;
  x: number;
  y: number;
  lastProcessedInputSequence?: number;
};

type SyncEntitiesRequest = {
  type: "syncEntities";
  entities: ZombieEntity[];
  slowActive: boolean;
  shieldActive: boolean;
  speedActive: boolean;
  invulnerableUntil: number;
  pushbackPulseSequence: number;
};

type ZombieSelfState = {
  id: string;
  x: number;
  y: number;
  lastProcessedInputSequence: number;
};

type SyncZombieSelfStatesRequest = {
  type: "syncZombieSelfStates";
  states: ZombieSelfState[];
  slowActive: boolean;
  shieldActive: boolean;
  speedActive: boolean;
  invulnerableUntil: number;
  pushbackPulseSequence: number;
};

type ZombieInputRequest = {
  type: "zombieInput";
  inputX: number;
  inputY: number;
  inputSequence: number;
};

type SyncHealthRequest = {
  type: "syncHealth";
  hearts: number;
};

type GameOverRequest = {
  type: "gameOver";
};

type SyncInventoryRequest = {
  type: "syncInventory";
  slots: string[];
};

type SyncPauseStateRequest = {
  type: "syncPauseState";
  paused: boolean;
  reason?: string;
};

type SyncRuntimeConfigRequest = {
  type: "syncRuntimeConfig";
  changes: Record<string, number | string>;
};

type ClientMessage =
  | JoinRequest
  | SyncWorldStateRequest
  | SyncSurvivorStateRequest
  | SyncEntitiesRequest
  | SyncZombieSelfStatesRequest
  | ZombieInputRequest
  | SyncHealthRequest
  | GameOverRequest
  | SyncInventoryRequest
  | SyncPauseStateRequest
  | SyncRuntimeConfigRequest;

const ROOM_NOT_FOUND = "Room not found";
const INVALID_MESSAGE = "Invalid message";
const SURVIVOR_ALREADY_CONNECTED = "Survivor is already connected";
const INVALID_SURVIVOR_CREDENTIALS = "Invalid survivor credentials";
const ROOM_CLOSED_REASON = "Room closed";
const POLICY_VIOLATION_CODE = 1008;
const UNSUPPORTED_DATA_CODE = 1003;
const ROOM_CLOSED_CODE = 1001;
const SURVIVOR_CONNECT_GRACE_MS = 5000;
const roomConnections = new Map<string, Set<WebSocket>>();
const survivorConnectTimeouts = new Map<string, NodeJS.Timeout>();
const roomHostSockets = new Map<string, WebSocket>();
const roomZombieSockets = new Map<string, Map<string, WebSocket>>();
const roomEntitySnapshots = new Map<string, string>();
const roomZombieSelfSnapshots = new Map<string, Map<string, string>>();
const roomPauseStates = new Map<string, boolean>();
const roomRuntimeConfigSnapshots = new Map<string, string>();
const runtimeConfigNumericKeys = new Set([
  "chunkDeleteDelayMs",
  "defaultChunkSize",
  "defaultChunkGridSize",
  "defaultTileSize",
  "wallDensityPercent",
  "keepPaddingChunks",
  "survivorMovementSpeed",
  "zombieMovementSpeed",
  "zombieSpawnScreenFractionMin",
  "zombieSpawnScreenFractionMax",
  "movableZoneFraction",
  "entitySizeTileFraction",
  "survivorMaxHearts",
  "survivorInvulnerabilityMs",
  "survivorContactTileFraction",
  "survivorContactBounceDistance",
  "powerupSpawnMinMs",
  "powerupSpawnMaxMs",
  "powerupMaxHeld",
  "powerupPickupTileFraction",
  "powerupSpeedBoostMs",
  "powerupSlowMs",
  "powerupShieldMs",
  "survivorSpeedBoostMultiplier",
  "zombieSlowMultiplier",
  "powerupSlowRadius",
  "powerupPushbackRadius",
  "powerupPushbackEdgePadding",
  "powerupShieldRadius",
  "powerupShieldPushDistance",
  "powerupPushbackVisualMs",
  "worldSyncMinIntervalMs",
  "losRayRadiusTiles",
  "networkBroadcastIntervalMs",
  "remoteEntityBroadcastIntervalMs",
  "zombieSelfStateBroadcastIntervalMs",
  "zombieDriftSnapDistance",
  "remoteSmoothingRate",
]);
const runtimeConfigIntegerKeys = new Set([
  "defaultChunkSize",
  "defaultChunkGridSize",
  "defaultTileSize",
  "keepPaddingChunks",
  "survivorMaxHearts",
  "powerupMaxHeld",
  "losRayRadiusTiles",
]);
const runtimeConfigPositiveKeys = new Set([
  "defaultChunkSize",
  "defaultChunkGridSize",
  "defaultTileSize",
  "survivorMaxHearts",
  "survivorMovementSpeed",
  "zombieMovementSpeed",
  "powerupMaxHeld",
  "worldSyncMinIntervalMs",
  "losRayRadiusTiles",
  "networkBroadcastIntervalMs",
  "remoteEntityBroadcastIntervalMs",
  "zombieSelfStateBroadcastIntervalMs",
  "remoteSmoothingRate",
]);
const runtimeConfigFractionKeys = new Set([
  "zombieSpawnScreenFractionMin",
  "zombieSpawnScreenFractionMax",
  "movableZoneFraction",
  "entitySizeTileFraction",
  "survivorContactTileFraction",
  "powerupPickupTileFraction",
  "zombieSlowMultiplier",
]);
const runtimeConfigStringKeys = new Set([
  "powerupActivationKey",
  "powerupTypePushback",
  "powerupTypeSlow",
  "powerupTypeSpeed",
  "powerupTypeShield",
  "worldOpenColor",
  "worldWallColor",
  "survivorColor",
  "zombieColor",
  "pushbackColor",
  "slowColor",
  "speedColor",
  "shieldColor",
]);
let zombieSequence = 0;

function isPlayerRole(value: unknown): value is PlayerRole {
  if (value !== "survivor" && value !== "zombie") {
    return false;
  }

  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  return true;
}

function isChunkCoordinate(value: unknown): value is ChunkCoordinate {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.chunkX !== "number" || Number.isNaN(value.chunkX)) {
    return false;
  }

  if (typeof value.chunkY !== "number" || Number.isNaN(value.chunkY)) {
    return false;
  }

  return true;
}

function isWorldChunk(value: unknown): value is WorldChunk {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.chunkX !== "number" || Number.isNaN(value.chunkX)) {
    return false;
  }

  if (typeof value.chunkY !== "number" || Number.isNaN(value.chunkY)) {
    return false;
  }

  if (!Array.isArray(value.tiles)) {
    return false;
  }

  for (const tileValue of value.tiles) {
    if (typeof tileValue !== "number" || Number.isNaN(tileValue)) {
      return false;
    }
  }

  if (value.expiresAt !== null && (typeof value.expiresAt !== "number" || Number.isNaN(value.expiresAt))) {
    return false;
  }

  return true;
}

function parseRawData(data: RawData): string {
  if (typeof data === "string") {
    return data;
  }

  if (Array.isArray(data)) {
    return Buffer.concat(data).toString();
  }

  if (data instanceof Buffer) {
    return data.toString();
  }

  return Buffer.from(new Uint8Array(data)).toString();
}

function isJoinRequest(message: Record<string, unknown>): message is JoinRequest {
  if (message.type !== "joinRoom") {
    return false;
  }

  if (typeof message.joinCode !== "string") {
    return false;
  }

  if (!isPlayerRole(message.role)) {
    return false;
  }

  if ("survivorToken" in message && typeof message.survivorToken !== "string") {
    return false;
  }

  return true;
}

function isSyncWorldStateRequest(message: Record<string, unknown>): message is SyncWorldStateRequest {
  if (message.type !== "syncWorldState") {
    return false;
  }

  if (typeof message.viewportWidth !== "number" || Number.isNaN(message.viewportWidth)) {
    return false;
  }

  if (typeof message.viewportHeight !== "number" || Number.isNaN(message.viewportHeight)) {
    return false;
  }

  if (typeof message.chunkSize !== "number" || Number.isNaN(message.chunkSize)) {
    return false;
  }

  if (typeof message.chunkGridSize !== "number" || Number.isNaN(message.chunkGridSize)) {
    return false;
  }

  if (typeof message.tileSize !== "number" || Number.isNaN(message.tileSize)) {
    return false;
  }

  if (!Array.isArray(message.upsertChunks)) {
    return false;
  }

  for (const chunk of message.upsertChunks) {
    if (!isWorldChunk(chunk)) {
      return false;
    }
  }

  if (!Array.isArray(message.removeChunks)) {
    return false;
  }

  for (const chunkCoordinate of message.removeChunks) {
    if (!isChunkCoordinate(chunkCoordinate)) {
      return false;
    }
  }

  return true;
}

function isSyncSurvivorStateRequest(message: Record<string, unknown>): message is SyncSurvivorStateRequest {
  if (message.type !== "syncSurvivorState") {
    return false;
  }

  if (typeof message.survivorX !== "number" || Number.isNaN(message.survivorX)) {
    return false;
  }

  if (typeof message.survivorY !== "number" || Number.isNaN(message.survivorY)) {
    return false;
  }

  return true;
}

function isZombieEntity(value: unknown): value is ZombieEntity {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.id !== "string") {
    return false;
  }

  if (typeof value.x !== "number" || Number.isNaN(value.x)) {
    return false;
  }

  if (typeof value.y !== "number" || Number.isNaN(value.y)) {
    return false;
  }

  if ("lastProcessedInputSequence" in value) {
    if (
      typeof value.lastProcessedInputSequence !== "number" ||
      Number.isNaN(value.lastProcessedInputSequence) ||
      !Number.isInteger(value.lastProcessedInputSequence) ||
      value.lastProcessedInputSequence < 0
    ) {
      return false;
    }
  }

  return true;
}

function isZombieSelfState(value: unknown): value is ZombieSelfState {
  if (!isRecord(value)) {
    return false;
  }

  if (typeof value.id !== "string") {
    return false;
  }

  if (typeof value.x !== "number" || Number.isNaN(value.x)) {
    return false;
  }

  if (typeof value.y !== "number" || Number.isNaN(value.y)) {
    return false;
  }

  if (
    typeof value.lastProcessedInputSequence !== "number" ||
    Number.isNaN(value.lastProcessedInputSequence) ||
    !Number.isInteger(value.lastProcessedInputSequence) ||
    value.lastProcessedInputSequence < 0
  ) {
    return false;
  }

  return true;
}

function isSyncEntitiesRequest(message: Record<string, unknown>): message is SyncEntitiesRequest {
  if (message.type !== "syncEntities") {
    return false;
  }

  if (!Array.isArray(message.entities)) {
    return false;
  }

  for (const entity of message.entities) {
    if (!isZombieEntity(entity)) {
      return false;
    }
  }

  if (typeof message.slowActive !== "boolean") {
    return false;
  }

  if (typeof message.shieldActive !== "boolean") {
    return false;
  }

  if (typeof message.speedActive !== "boolean") {
    return false;
  }

  if (typeof message.invulnerableUntil !== "number" || Number.isNaN(message.invulnerableUntil)) {
    return false;
  }

  if (
    typeof message.pushbackPulseSequence !== "number" ||
    Number.isNaN(message.pushbackPulseSequence) ||
    !Number.isInteger(message.pushbackPulseSequence) ||
    message.pushbackPulseSequence < 0
  ) {
    return false;
  }

  return true;
}

function isSyncZombieSelfStatesRequest(message: Record<string, unknown>): message is SyncZombieSelfStatesRequest {
  if (message.type !== "syncZombieSelfStates") {
    return false;
  }

  if (!Array.isArray(message.states)) {
    return false;
  }

  for (const state of message.states) {
    if (!isZombieSelfState(state)) {
      return false;
    }
  }

  if (typeof message.slowActive !== "boolean") {
    return false;
  }

  if (typeof message.shieldActive !== "boolean") {
    return false;
  }

  if (typeof message.speedActive !== "boolean") {
    return false;
  }

  if (typeof message.invulnerableUntil !== "number" || Number.isNaN(message.invulnerableUntil)) {
    return false;
  }

  if (
    typeof message.pushbackPulseSequence !== "number" ||
    Number.isNaN(message.pushbackPulseSequence) ||
    !Number.isInteger(message.pushbackPulseSequence) ||
    message.pushbackPulseSequence < 0
  ) {
    return false;
  }

  return true;
}

function isDirectionValue(value: unknown): value is number {
  return value === -1 || value === 0 || value === 1;
}

function isZombieInputRequest(message: Record<string, unknown>): message is ZombieInputRequest {
  if (message.type !== "zombieInput") {
    return false;
  }

  if (!isDirectionValue(message.inputX)) {
    return false;
  }

  if (!isDirectionValue(message.inputY)) {
    return false;
  }

  if (
    typeof message.inputSequence !== "number" ||
    Number.isNaN(message.inputSequence) ||
    !Number.isInteger(message.inputSequence) ||
    message.inputSequence <= 0
  ) {
    return false;
  }

  return true;
}

function isSyncHealthRequest(message: Record<string, unknown>): message is SyncHealthRequest {
  if (message.type !== "syncHealth") {
    return false;
  }

  if (typeof message.hearts !== "number" || Number.isNaN(message.hearts)) {
    return false;
  }

  return true;
}

function isGameOverRequest(message: Record<string, unknown>): message is GameOverRequest {
  return message.type === "gameOver";
}

function isSyncInventoryRequest(message: Record<string, unknown>): message is SyncInventoryRequest {
  if (message.type !== "syncInventory") {
    return false;
  }

  if (!Array.isArray(message.slots) || message.slots.length > 2) {
    return false;
  }

  for (const slot of message.slots) {
    if (typeof slot !== "string") {
      return false;
    }
  }

  return true;
}

function isSyncPauseStateRequest(message: Record<string, unknown>): message is SyncPauseStateRequest {
  if (message.type !== "syncPauseState") {
    return false;
  }

  if (typeof message.paused !== "boolean") {
    return false;
  }

  if ("reason" in message && typeof message.reason !== "string") {
    return false;
  }

  return true;
}

function isRuntimeConfigChanges(value: unknown): value is Record<string, number | string> {
  if (!isRecord(value)) {
    return false;
  }

  const entries = Object.entries(value);

  if (entries.length > runtimeConfigNumericKeys.size + runtimeConfigStringKeys.size) {
    return false;
  }

  for (const [key, setting] of entries) {
    if (runtimeConfigNumericKeys.has(key)) {
      if (typeof setting !== "number" || !Number.isFinite(setting) || setting < 0 || setting > 1000000) {
        return false;
      }

      if (runtimeConfigIntegerKeys.has(key) && !Number.isInteger(setting)) {
        return false;
      }

      if (runtimeConfigPositiveKeys.has(key) && setting <= 0) {
        return false;
      }

      if (runtimeConfigFractionKeys.has(key) && setting > 1) {
        return false;
      }

      if (key === "wallDensityPercent" && setting > 100) {
        return false;
      }

      continue;
    }

    if (
      !runtimeConfigStringKeys.has(key) ||
      typeof setting !== "string" ||
      setting.length === 0 ||
      setting.length > 32
    ) {
      return false;
    }

    if (
      key.endsWith("Color") &&
      !/^#[0-9a-f]{6}$/i.test(setting)
    ) {
      return false;
    }
  }

  return true;
}

function isSyncRuntimeConfigRequest(
  message: Record<string, unknown>,
): message is SyncRuntimeConfigRequest {
  return message.type === "syncRuntimeConfig" && isRuntimeConfigChanges(message.changes);
}

function parseClientMessage(data: RawData): ClientMessage | null {
  const rawText = parseRawData(data);
  let message: unknown;

  try {
    message = JSON.parse(rawText);
  } catch {
    return null;
  }

  if (!isRecord(message)) {
    return null;
  }

  if (isJoinRequest(message)) {
    return message;
  }

  if (isSyncWorldStateRequest(message)) {
    return message;
  }

  if (isSyncSurvivorStateRequest(message)) {
    return message;
  }

  if (isSyncEntitiesRequest(message)) {
    return message;
  }

  if (isSyncZombieSelfStatesRequest(message)) {
    return message;
  }

  if (isZombieInputRequest(message)) {
    return message;
  }

  if (isSyncHealthRequest(message)) {
    return message;
  }

  if (isGameOverRequest(message)) {
    return message;
  }

  if (isSyncInventoryRequest(message)) {
    return message;
  }

  if (isSyncPauseStateRequest(message)) {
    return message;
  }

  if (isSyncRuntimeConfigRequest(message)) {
    return message;
  }

  return null;
}

function addRoomConnection(joinCode: string, socket: WebSocket): void {
  const existingConnections = roomConnections.get(joinCode);

  if (existingConnections) {
    existingConnections.add(socket);
    return;
  }

  roomConnections.set(joinCode, new Set<WebSocket>([socket]));
}

function removeRoomConnection(joinCode: string, socket: WebSocket): void {
  const existingConnections = roomConnections.get(joinCode);

  if (!existingConnections) {
    return;
  }

  existingConnections.delete(socket);

  if (existingConnections.size === 0) {
    roomConnections.delete(joinCode);
  }
}

export function scheduleSurvivorConnectTimeout(joinCode: string): void {
  cancelSurvivorConnectTimeout(joinCode);

  const timeout = setTimeout(() => {
    survivorConnectTimeouts.delete(joinCode);
    const room = findRoom(joinCode);

    if (!room || room.survivorConnected) {
      return;
    }

    destroyRoom(joinCode);
  }, SURVIVOR_CONNECT_GRACE_MS);

  survivorConnectTimeouts.set(joinCode, timeout);
}

function cancelSurvivorConnectTimeout(joinCode: string): void {
  const timeout = survivorConnectTimeouts.get(joinCode);

  if (!timeout) {
    return;
  }

  clearTimeout(timeout);
  survivorConnectTimeouts.delete(joinCode);
}

function destroyRoom(joinCode: string): void {
  cancelSurvivorConnectTimeout(joinCode);
  const connections = roomConnections.get(joinCode);
  roomConnections.delete(joinCode);
  roomHostSockets.delete(joinCode);
  roomZombieSockets.delete(joinCode);
  roomEntitySnapshots.delete(joinCode);
  roomZombieSelfSnapshots.delete(joinCode);
  roomPauseStates.delete(joinCode);
  roomRuntimeConfigSnapshots.delete(joinCode);
  deleteRoom(joinCode);

  if (!connections) {
    return;
  }

  for (const connection of connections) {
    if (connection.readyState !== WebSocket.OPEN && connection.readyState !== WebSocket.CONNECTING) {
      continue;
    }

    connection.close(ROOM_CLOSED_CODE, ROOM_CLOSED_REASON);
  }
}

function sendToSocket(socket: WebSocket | undefined, message: string): void {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(message);
}

function broadcastToRoom(joinCode: string, message: string): void {
  const connections = roomConnections.get(joinCode);

  if (!connections) {
    return;
  }

  for (const connection of connections) {
    if (connection.readyState !== WebSocket.OPEN) {
      continue;
    }

    connection.send(message);
  }
}

function registerZombie(joinCode: string, socket: WebSocket): string {
  zombieSequence += 1;
  const zombieId = `z${zombieSequence}`;
  const existing = roomZombieSockets.get(joinCode);

  if (existing) {
    existing.set(zombieId, socket);
  } else {
    roomZombieSockets.set(joinCode, new Map<string, WebSocket>([[zombieId, socket]]));
  }

  return zombieId;
}

function unregisterZombie(joinCode: string, zombieId: string): void {
  const zombies = roomZombieSockets.get(joinCode);

  if (!zombies) {
    return;
  }

  zombies.delete(zombieId);

  if (zombies.size === 0) {
    roomZombieSockets.delete(joinCode);
  }
}

function notifyHostZombieJoined(joinCode: string, zombieId: string): void {
  const hostMessage = JSON.stringify({ type: "zombieJoined", zombieId });
  sendToSocket(roomHostSockets.get(joinCode), hostMessage);
}

function notifyHostZombieLeft(joinCode: string, zombieId: string): void {
  const hostMessage = JSON.stringify({ type: "zombieLeft", zombieId });
  sendToSocket(roomHostSockets.get(joinCode), hostMessage);
}

function announceExistingZombiesToHost(joinCode: string): void {
  const zombies = roomZombieSockets.get(joinCode);

  if (!zombies) {
    return;
  }

  for (const zombieId of zombies.keys()) {
    notifyHostZombieJoined(joinCode, zombieId);
  }
}

function broadcastEntities(room: Room, request: SyncEntitiesRequest): void {
  const connections = roomConnections.get(room.joinCode);

  if (!connections || connections.size === 0) {
    return;
  }

  const entityMessage = JSON.stringify({
    type: "entityState",
    entities: request.entities,
    slowActive: request.slowActive,
    shieldActive: request.shieldActive,
    speedActive: request.speedActive,
    invulnerableUntil: request.invulnerableUntil,
    pushbackPulseSequence: request.pushbackPulseSequence,
  });
  roomEntitySnapshots.set(room.joinCode, entityMessage);

  for (const connection of connections) {
    if (connection.readyState !== WebSocket.OPEN) {
      continue;
    }

    connection.send(entityMessage);
  }
}

function sendZombieSelfStates(room: Room, request: SyncZombieSelfStatesRequest): void {
  const zombies = roomZombieSockets.get(room.joinCode);

  if (!zombies || zombies.size === 0) {
    return;
  }

  const existingSnapshots = roomZombieSelfSnapshots.get(room.joinCode) ?? new Map<string, string>();

  for (const state of request.states) {
    const zombieSocket = zombies.get(state.id);

    if (!zombieSocket || zombieSocket.readyState !== WebSocket.OPEN) {
      continue;
    }

    const selfStateMessage = JSON.stringify({
      type: "zombieSelfState",
      zombieId: state.id,
      x: state.x,
      y: state.y,
      lastProcessedInputSequence: state.lastProcessedInputSequence,
      slowActive: request.slowActive,
      shieldActive: request.shieldActive,
      speedActive: request.speedActive,
      invulnerableUntil: request.invulnerableUntil,
      pushbackPulseSequence: request.pushbackPulseSequence,
    });
    existingSnapshots.set(state.id, selfStateMessage);
    zombieSocket.send(selfStateMessage);
  }

  roomZombieSelfSnapshots.set(room.joinCode, existingSnapshots);
}

function broadcastWorldState(room: Room, removedChunks: ChunkCoordinate[]): void {
  const connections = roomConnections.get(room.joinCode);

  if (!connections || connections.size === 0) {
    return;
  }

  const worldMessage = JSON.stringify({
    type: "worldState",
    chunkSize: room.worldState.chunkSize,
    chunkGridSize: room.worldState.chunkGridSize,
    tileSize: room.worldState.tileSize,
    removedChunks,
    chunks: [...room.worldState.chunks.values()],
  });

  for (const connection of connections) {
    if (connection.readyState !== WebSocket.OPEN) {
      continue;
    }

    connection.send(worldMessage);
  }
}

function broadcastSurvivorState(room: Room): void {
  const connections = roomConnections.get(room.joinCode);

  if (!connections || connections.size === 0) {
    return;
  }

  const survivorStateMessage = JSON.stringify({
    type: "survivorState",
    survivorX: room.worldState.survivorX,
    survivorY: room.worldState.survivorY,
  });

  for (const connection of connections) {
    if (connection.readyState !== WebSocket.OPEN) {
      continue;
    }

    connection.send(survivorStateMessage);
  }
}

function applySurvivorWorldUpdate(room: Room, request: SyncWorldStateRequest): ChunkCoordinate[] {
  room.worldState.viewportWidth = request.viewportWidth;
  room.worldState.viewportHeight = request.viewportHeight;
  room.worldState.chunkSize = request.chunkSize;
  room.worldState.chunkGridSize = request.chunkGridSize;
  room.worldState.tileSize = request.tileSize;

  for (const chunk of request.upsertChunks) {
    room.worldState.chunks.set(getChunkKey(chunk.chunkX, chunk.chunkY), chunk);
  }

  const removedChunks: ChunkCoordinate[] = [];

  for (const chunkCoordinate of request.removeChunks) {
    const key = getChunkKey(chunkCoordinate.chunkX, chunkCoordinate.chunkY);

    if (!room.worldState.chunks.has(key)) {
      continue;
    }

    room.worldState.chunks.delete(key);
    removedChunks.push(chunkCoordinate);
  }

  return removedChunks;
}

function applySurvivorPositionUpdate(room: Room, request: SyncSurvivorStateRequest): void {
  room.worldState.survivorX = request.survivorX;
  room.worldState.survivorY = request.survivorY;
}

export function attachRoomWebSocketHandlers(webSocketServer: WebSocketServer): void {
  webSocketServer.on("connection", (socket) => {
    let joinedRoom: Room | undefined;
    let joinedRole: PlayerRole | undefined;
    let zombieId: string | undefined;

    socket.on("message", (data) => {
      const request = parseClientMessage(data);

      if (!request) {
        socket.close(UNSUPPORTED_DATA_CODE, INVALID_MESSAGE);
        return;
      }

      if (request.type === "joinRoom") {
        if (joinedRoom) {
          return;
        }

        const room = findRoom(request.joinCode);

        if (!room) {
          socket.close(POLICY_VIOLATION_CODE, ROOM_NOT_FOUND);
          return;
        }

        if (request.role === "survivor" && room.survivorConnected) {
          socket.close(POLICY_VIOLATION_CODE, SURVIVOR_ALREADY_CONNECTED);
          return;
        }

        if (request.role === "survivor" && request.survivorToken !== room.survivorToken) {
          socket.close(POLICY_VIOLATION_CODE, INVALID_SURVIVOR_CREDENTIALS);
          return;
        }

        joinedRoom = room;
        joinedRole = request.role;
        markPlayerJoined(room, request.role);
        addRoomConnection(room.joinCode, socket);

        if (request.role === "survivor") {
          cancelSurvivorConnectTimeout(room.joinCode);
          roomHostSockets.set(room.joinCode, socket);
          roomPauseStates.set(room.joinCode, false);
        } else {
          zombieId = registerZombie(room.joinCode, socket);
        }

        socket.send(JSON.stringify({
          type: "roomJoined",
          joinCode: request.joinCode,
          role: request.role,
          assignedId: zombieId ?? null,
          survivorX: room.worldState.survivorX,
          survivorY: room.worldState.survivorY,
        }));

        broadcastWorldState(room, []);

        if (request.role === "survivor") {
          announceExistingZombiesToHost(room.joinCode);
        } else if (zombieId) {
          notifyHostZombieJoined(room.joinCode, zombieId);
          const runtimeConfigSnapshot = roomRuntimeConfigSnapshots.get(room.joinCode);
          const entitySnapshot = roomEntitySnapshots.get(room.joinCode);
          const selfSnapshot = roomZombieSelfSnapshots.get(room.joinCode)?.get(zombieId);
          const paused = roomPauseStates.get(room.joinCode);

          if (runtimeConfigSnapshot) {
            sendToSocket(socket, runtimeConfigSnapshot);
          }

          if (entitySnapshot) {
            sendToSocket(socket, entitySnapshot);
          }

          if (selfSnapshot) {
            sendToSocket(socket, selfSnapshot);
          }

          if (paused === true) {
            sendToSocket(socket, JSON.stringify({
              type: "pauseState",
              paused: true,
              reason: "manual",
            }));
          }
        }

        return;
      }

      if (!joinedRoom || !joinedRole) {
        socket.close(POLICY_VIOLATION_CODE, "Join room first");
        return;
      }

      if (request.type === "syncWorldState") {
        if (joinedRole !== "survivor") {
          return;
        }

        const removedChunks = applySurvivorWorldUpdate(joinedRoom, request);
        broadcastWorldState(joinedRoom, removedChunks);
        return;
      }

      if (request.type === "syncSurvivorState") {
        if (joinedRole !== "survivor") {
          return;
        }

        applySurvivorPositionUpdate(joinedRoom, request);
        broadcastSurvivorState(joinedRoom);
        return;
      }

      if (request.type === "syncEntities") {
        if (joinedRole !== "survivor") {
          return;
        }

        broadcastEntities(joinedRoom, request);
        return;
      }

      if (request.type === "syncZombieSelfStates") {
        if (joinedRole !== "survivor") {
          return;
        }

        sendZombieSelfStates(joinedRoom, request);
        return;
      }

      if (request.type === "syncHealth") {
        if (joinedRole !== "survivor") {
          return;
        }

        broadcastToRoom(joinedRoom.joinCode, JSON.stringify({
          type: "healthState",
          hearts: request.hearts,
        }));
        return;
      }

      if (request.type === "gameOver") {
        if (joinedRole !== "survivor") {
          return;
        }

        broadcastToRoom(joinedRoom.joinCode, JSON.stringify({ type: "gameOver" }));
        return;
      }

      if (request.type === "syncInventory") {
        if (joinedRole !== "survivor") {
          return;
        }

        broadcastToRoom(joinedRoom.joinCode, JSON.stringify({
          type: "inventoryState",
          slots: request.slots,
        }));
        return;
      }

      if (request.type === "syncPauseState") {
        if (joinedRole !== "survivor") {
          return;
        }

        roomPauseStates.set(joinedRoom.joinCode, request.paused);
        broadcastToRoom(joinedRoom.joinCode, JSON.stringify({
          type: "pauseState",
          paused: request.paused,
          reason: request.reason ?? "manual",
        }));
        return;
      }

      if (request.type === "syncRuntimeConfig") {
        if (joinedRole !== "survivor") {
          return;
        }

        const runtimeConfigMessage = JSON.stringify({
          type: "runtimeConfigState",
          changes: request.changes,
        });
        roomRuntimeConfigSnapshots.set(joinedRoom.joinCode, runtimeConfigMessage);
        broadcastToRoom(joinedRoom.joinCode, runtimeConfigMessage);
        return;
      }

      if (request.type === "zombieInput") {
        if (joinedRole !== "zombie" || !zombieId) {
          return;
        }

        const inputMessage = JSON.stringify({
          type: "zombieInput",
          zombieId,
          inputX: request.inputX,
          inputY: request.inputY,
          inputSequence: request.inputSequence,
        });
        sendToSocket(roomHostSockets.get(joinedRoom.joinCode), inputMessage);
      }
    });

    socket.on("close", () => {
      if (!joinedRoom || !joinedRole) {
        return;
      }

      if (joinedRole === "survivor") {
        destroyRoom(joinedRoom.joinCode);
        return;
      }

      removeRoomConnection(joinedRoom.joinCode, socket);
      markPlayerLeft(joinedRoom, joinedRole);

      if (zombieId) {
        unregisterZombie(joinedRoom.joinCode, zombieId);
        notifyHostZombieLeft(joinedRoom.joinCode, zombieId);
      }
    });

    socket.on("error", () => {
      socket.close();
    });
  });
}
