import crypto from "node:crypto";

export type PlayerRole = "survivor" | "zombie";

export type WorldChunk = {
  chunkX: number;
  chunkY: number;
  tiles: number[];
  expiresAt: number | null;
};

export type RoomWorldState = {
  survivorX: number;
  survivorY: number;
  viewportWidth: number;
  viewportHeight: number;
  chunkSize: number;
  chunkGridSize: number;
  tileSize: number;
  chunks: Map<string, WorldChunk>;
};

export type Room = {
  joinCode: string;
  survivorToken: string;
  survivorConnected: boolean;
  zombies: number;
  worldState: RoomWorldState;
};

const JOIN_CODE_PATTERN = /^\d{6}$/;
const JOIN_CODE_LENGTH = 6;
const JOIN_CODE_RANGE = 1_000_000;
const JOIN_CODE_ALLOCATION_ATTEMPTS = 100;
const DEFAULT_CHUNK_SIZE = 512;
const DEFAULT_CHUNK_GRID_SIZE = 8;
const DEFAULT_TILE_SIZE = 64;
const rooms = new Map<string, Room>();

function createWorldState(): RoomWorldState {
  return {
    survivorX: 0,
    survivorY: 0,
    viewportWidth: DEFAULT_CHUNK_SIZE,
    viewportHeight: DEFAULT_CHUNK_SIZE,
    chunkSize: DEFAULT_CHUNK_SIZE,
    chunkGridSize: DEFAULT_CHUNK_GRID_SIZE,
    tileSize: DEFAULT_TILE_SIZE,
    chunks: new Map<string, WorldChunk>(),
  };
}

export function getChunkKey(chunkX: number, chunkY: number): string {
  return `${chunkX},${chunkY}`;
}

export function isValidJoinCode(joinCode: string): boolean {
  return JOIN_CODE_PATTERN.test(joinCode);
}

function generateUniqueJoinCode(): string | null {
  let attempt = 0;

  while (attempt < JOIN_CODE_ALLOCATION_ATTEMPTS) {
    const candidate = crypto
      .randomInt(0, JOIN_CODE_RANGE)
      .toString()
      .padStart(JOIN_CODE_LENGTH, "0");

    if (!rooms.has(candidate)) {
      return candidate;
    }

    attempt += 1;
  }

  return null;
}

export function createRoom(): Room | null {
  const joinCode = generateUniqueJoinCode();

  if (joinCode === null) {
    return null;
  }

  const room: Room = {
    joinCode,
    survivorToken: crypto.randomUUID(),
    survivorConnected: false,
    zombies: 0,
    worldState: createWorldState(),
  };

  rooms.set(joinCode, room);
  return room;
}

export function findRoom(joinCode: string): Room | undefined {
  return rooms.get(joinCode);
}

export function hasRoom(joinCode: string): boolean {
  return rooms.has(joinCode);
}

export function deleteRoom(joinCode: string): void {
  rooms.delete(joinCode);
}

export function markPlayerJoined(room: Room, role: PlayerRole): void {
  if (role === "survivor") {
    room.survivorConnected = true;
    return;
  }

  room.zombies += 1;
}

export function markPlayerLeft(room: Room, role: PlayerRole): void {
  if (role === "survivor") {
    room.survivorConnected = false;
    return;
  }

  room.zombies = Math.max(0, room.zombies - 1);
}
