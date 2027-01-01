import { GAME_CONFIG } from "./mod-config.js";
import { MOD_RUNTIME_DEFAULTS } from "./mod-runtime-defaults.js";

export const GAME_STATE_MAIN_MENU = GAME_CONFIG.states.mainMenu;
export const GAME_STATE_ZOMBIE_LOBBY = GAME_CONFIG.states.zombieLobby;
export const GAME_STATE_IN_GAME = GAME_CONFIG.states.inGame;
export const GAME_STATE_GAME_OVER = GAME_CONFIG.states.gameOver;
export let CHUNK_DELETE_DELAY_MS = GAME_CONFIG.world.chunkDeleteDelayMs;
export let DEFAULT_CHUNK_SIZE = GAME_CONFIG.world.defaultChunkSize;
export let DEFAULT_CHUNK_GRID_SIZE = GAME_CONFIG.world.defaultChunkGridSize;
export let DEFAULT_TILE_SIZE = GAME_CONFIG.world.defaultTileSize;
export let WALL_DENSITY_PERCENT = GAME_CONFIG.world.wallDensityPercent;
export let KEEP_PADDING_CHUNKS = GAME_CONFIG.world.keepPaddingChunks;
export let MOVEMENT_SPEED = GAME_CONFIG.survivor.movementSpeed;
export let ZOMBIE_MOVEMENT_SPEED = GAME_CONFIG.zombie.movementSpeed;
export let ZOMBIE_SPAWN_SCREEN_FRACTION_MIN = GAME_CONFIG.zombie.spawnScreenFractionMin;
export let ZOMBIE_SPAWN_SCREEN_FRACTION_MAX = GAME_CONFIG.zombie.spawnScreenFractionMax;
export let MOVABLE_ZONE_FRACTION = GAME_CONFIG.entity.movableZoneFraction;
export let ENTITY_SIZE_TILE_FRACTION = GAME_CONFIG.entity.sizeTileFraction;
export let SURVIVOR_MAX_HEARTS = GAME_CONFIG.survivor.maxHearts;
export let SURVIVOR_INVULNERABILITY_MS = GAME_CONFIG.survivor.invulnerabilityMs;
export let SURVIVOR_CONTACT_TILE_FRACTION = GAME_CONFIG.survivor.contactTileFraction;
export let SURVIVOR_CONTACT_BOUNCE_DISTANCE = GAME_CONFIG.survivor.contactBounceDistance;
export let POWERUP_SPAWN_MIN_MS = GAME_CONFIG.powerups.spawnMinMs;
export let POWERUP_SPAWN_MAX_MS = GAME_CONFIG.powerups.spawnMaxMs;
export let POWERUP_MAX_HELD = GAME_CONFIG.powerups.maxHeld;
export let POWERUP_PICKUP_TILE_FRACTION = GAME_CONFIG.powerups.pickupTileFraction;
export let POWERUP_ACTIVATION_KEY = GAME_CONFIG.powerups.activationKey;
export let POWERUP_TYPE_PUSHBACK = GAME_CONFIG.powerups.types.pushback;
export let POWERUP_TYPE_SLOW = GAME_CONFIG.powerups.types.slow;
export let POWERUP_TYPE_SPEED = GAME_CONFIG.powerups.types.speed;
export let POWERUP_TYPE_SHIELD = GAME_CONFIG.powerups.types.shield;
export let POWERUP_SPEED_BOOST_MS = GAME_CONFIG.powerups.speedBoostMs;
export let POWERUP_SLOW_MS = GAME_CONFIG.powerups.slowMs;
export let POWERUP_SHIELD_MS = GAME_CONFIG.powerups.shieldMs;
export let SURVIVOR_SPEED_BOOST_MULTIPLIER = GAME_CONFIG.survivor.speedBoostMultiplier;
export let ZOMBIE_SLOW_MULTIPLIER = GAME_CONFIG.zombie.slowMultiplier;
export let POWERUP_SLOW_RADIUS = GAME_CONFIG.powerups.slowRadius;
export let POWERUP_PUSHBACK_RADIUS = GAME_CONFIG.powerups.pushbackRadius;
export let POWERUP_PUSHBACK_EDGE_PADDING = GAME_CONFIG.powerups.pushbackEdgePadding;
export let POWERUP_SHIELD_RADIUS = GAME_CONFIG.powerups.shieldRadius;
export let POWERUP_SHIELD_PUSH_DISTANCE = GAME_CONFIG.powerups.shieldPushDistance;
export let POWERUP_PUSHBACK_VISUAL_MS = GAME_CONFIG.powerups.pushbackVisualMs;
export let WORLD_SYNC_MIN_INTERVAL_MS = GAME_CONFIG.networking.worldSyncMinIntervalMs;
export let LOS_RAY_RADIUS_TILES = GAME_CONFIG.world.losRayRadiusTiles;
export let NETWORK_BROADCAST_INTERVAL_MS = GAME_CONFIG.networking.broadcastIntervalMs;
export let REMOTE_ENTITY_BROADCAST_INTERVAL_MS = GAME_CONFIG.networking.remoteEntityBroadcastIntervalMs;
export let ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS = GAME_CONFIG.networking.zombieSelfStateBroadcastIntervalMs;
export let ZOMBIE_DRIFT_SNAP_DISTANCE = GAME_CONFIG.zombie.driftSnapDistance;
export let REMOTE_SMOOTHING_RATE = GAME_CONFIG.networking.remoteSmoothingRate;
export let WORLD_OPEN_COLOR = MOD_RUNTIME_DEFAULTS.worldOpenColor;
export let WORLD_WALL_COLOR = MOD_RUNTIME_DEFAULTS.worldWallColor;
export let SURVIVOR_COLOR = MOD_RUNTIME_DEFAULTS.survivorColor;
export let ZOMBIE_COLOR = MOD_RUNTIME_DEFAULTS.zombieColor;
export let PUSHBACK_COLOR = MOD_RUNTIME_DEFAULTS.pushbackColor;
export let SLOW_COLOR = MOD_RUNTIME_DEFAULTS.slowColor;
export let SPEED_COLOR = MOD_RUNTIME_DEFAULTS.speedColor;
export let SHIELD_COLOR = MOD_RUNTIME_DEFAULTS.shieldColor;

function readRuntimeConfig() {
  return {
    chunkDeleteDelayMs: CHUNK_DELETE_DELAY_MS,
    defaultChunkSize: DEFAULT_CHUNK_SIZE,
    defaultChunkGridSize: DEFAULT_CHUNK_GRID_SIZE,
    defaultTileSize: DEFAULT_TILE_SIZE,
    wallDensityPercent: WALL_DENSITY_PERCENT,
    keepPaddingChunks: KEEP_PADDING_CHUNKS,
    survivorMovementSpeed: MOVEMENT_SPEED,
    zombieMovementSpeed: ZOMBIE_MOVEMENT_SPEED,
    zombieSpawnScreenFractionMin: ZOMBIE_SPAWN_SCREEN_FRACTION_MIN,
    zombieSpawnScreenFractionMax: ZOMBIE_SPAWN_SCREEN_FRACTION_MAX,
    movableZoneFraction: MOVABLE_ZONE_FRACTION,
    entitySizeTileFraction: ENTITY_SIZE_TILE_FRACTION,
    survivorMaxHearts: SURVIVOR_MAX_HEARTS,
    survivorInvulnerabilityMs: SURVIVOR_INVULNERABILITY_MS,
    survivorContactTileFraction: SURVIVOR_CONTACT_TILE_FRACTION,
    survivorContactBounceDistance: SURVIVOR_CONTACT_BOUNCE_DISTANCE,
    powerupSpawnMinMs: POWERUP_SPAWN_MIN_MS,
    powerupSpawnMaxMs: POWERUP_SPAWN_MAX_MS,
    powerupMaxHeld: POWERUP_MAX_HELD,
    powerupPickupTileFraction: POWERUP_PICKUP_TILE_FRACTION,
    powerupActivationKey: POWERUP_ACTIVATION_KEY,
    powerupTypePushback: POWERUP_TYPE_PUSHBACK,
    powerupTypeSlow: POWERUP_TYPE_SLOW,
    powerupTypeSpeed: POWERUP_TYPE_SPEED,
    powerupTypeShield: POWERUP_TYPE_SHIELD,
    powerupSpeedBoostMs: POWERUP_SPEED_BOOST_MS,
    powerupSlowMs: POWERUP_SLOW_MS,
    powerupShieldMs: POWERUP_SHIELD_MS,
    survivorSpeedBoostMultiplier: SURVIVOR_SPEED_BOOST_MULTIPLIER,
    zombieSlowMultiplier: ZOMBIE_SLOW_MULTIPLIER,
    powerupSlowRadius: POWERUP_SLOW_RADIUS,
    powerupPushbackRadius: POWERUP_PUSHBACK_RADIUS,
    powerupPushbackEdgePadding: POWERUP_PUSHBACK_EDGE_PADDING,
    powerupShieldRadius: POWERUP_SHIELD_RADIUS,
    powerupShieldPushDistance: POWERUP_SHIELD_PUSH_DISTANCE,
    powerupPushbackVisualMs: POWERUP_PUSHBACK_VISUAL_MS,
    worldSyncMinIntervalMs: WORLD_SYNC_MIN_INTERVAL_MS,
    losRayRadiusTiles: LOS_RAY_RADIUS_TILES,
    networkBroadcastIntervalMs: NETWORK_BROADCAST_INTERVAL_MS,
    remoteEntityBroadcastIntervalMs: REMOTE_ENTITY_BROADCAST_INTERVAL_MS,
    zombieSelfStateBroadcastIntervalMs: ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS,
    zombieDriftSnapDistance: ZOMBIE_DRIFT_SNAP_DISTANCE,
    remoteSmoothingRate: REMOTE_SMOOTHING_RATE,
    worldOpenColor: WORLD_OPEN_COLOR,
    worldWallColor: WORLD_WALL_COLOR,
    survivorColor: SURVIVOR_COLOR,
    zombieColor: ZOMBIE_COLOR,
    pushbackColor: PUSHBACK_COLOR,
    slowColor: SLOW_COLOR,
    speedColor: SPEED_COLOR,
    shieldColor: SHIELD_COLOR,
  };
}

function readLocalModConfig() {
  return {
    chunkDeleteDelayMs: GAME_CONFIG.world.chunkDeleteDelayMs,
    defaultChunkSize: GAME_CONFIG.world.defaultChunkSize,
    defaultChunkGridSize: GAME_CONFIG.world.defaultChunkGridSize,
    defaultTileSize: GAME_CONFIG.world.defaultTileSize,
    wallDensityPercent: GAME_CONFIG.world.wallDensityPercent,
    keepPaddingChunks: GAME_CONFIG.world.keepPaddingChunks,
    survivorMovementSpeed: GAME_CONFIG.survivor.movementSpeed,
    zombieMovementSpeed: GAME_CONFIG.zombie.movementSpeed,
    zombieSpawnScreenFractionMin: GAME_CONFIG.zombie.spawnScreenFractionMin,
    zombieSpawnScreenFractionMax: GAME_CONFIG.zombie.spawnScreenFractionMax,
    movableZoneFraction: GAME_CONFIG.entity.movableZoneFraction,
    entitySizeTileFraction: GAME_CONFIG.entity.sizeTileFraction,
    survivorMaxHearts: GAME_CONFIG.survivor.maxHearts,
    survivorInvulnerabilityMs: GAME_CONFIG.survivor.invulnerabilityMs,
    survivorContactTileFraction: GAME_CONFIG.survivor.contactTileFraction,
    survivorContactBounceDistance: GAME_CONFIG.survivor.contactBounceDistance,
    powerupSpawnMinMs: GAME_CONFIG.powerups.spawnMinMs,
    powerupSpawnMaxMs: GAME_CONFIG.powerups.spawnMaxMs,
    powerupMaxHeld: GAME_CONFIG.powerups.maxHeld,
    powerupPickupTileFraction: GAME_CONFIG.powerups.pickupTileFraction,
    powerupActivationKey: GAME_CONFIG.powerups.activationKey,
    powerupTypePushback: GAME_CONFIG.powerups.types.pushback,
    powerupTypeSlow: GAME_CONFIG.powerups.types.slow,
    powerupTypeSpeed: GAME_CONFIG.powerups.types.speed,
    powerupTypeShield: GAME_CONFIG.powerups.types.shield,
    powerupSpeedBoostMs: GAME_CONFIG.powerups.speedBoostMs,
    powerupSlowMs: GAME_CONFIG.powerups.slowMs,
    powerupShieldMs: GAME_CONFIG.powerups.shieldMs,
    survivorSpeedBoostMultiplier: GAME_CONFIG.survivor.speedBoostMultiplier,
    zombieSlowMultiplier: GAME_CONFIG.zombie.slowMultiplier,
    powerupSlowRadius: GAME_CONFIG.powerups.slowRadius,
    powerupPushbackRadius: GAME_CONFIG.powerups.pushbackRadius,
    powerupPushbackEdgePadding: GAME_CONFIG.powerups.pushbackEdgePadding,
    powerupShieldRadius: GAME_CONFIG.powerups.shieldRadius,
    powerupShieldPushDistance: GAME_CONFIG.powerups.shieldPushDistance,
    powerupPushbackVisualMs: GAME_CONFIG.powerups.pushbackVisualMs,
    worldSyncMinIntervalMs: GAME_CONFIG.networking.worldSyncMinIntervalMs,
    losRayRadiusTiles: GAME_CONFIG.world.losRayRadiusTiles,
    networkBroadcastIntervalMs: GAME_CONFIG.networking.broadcastIntervalMs,
    remoteEntityBroadcastIntervalMs: GAME_CONFIG.networking.remoteEntityBroadcastIntervalMs,
    zombieSelfStateBroadcastIntervalMs: GAME_CONFIG.networking.zombieSelfStateBroadcastIntervalMs,
    zombieDriftSnapDistance: GAME_CONFIG.zombie.driftSnapDistance,
    remoteSmoothingRate: GAME_CONFIG.networking.remoteSmoothingRate,
  };
}

function resetRuntimeConfigToDefaults() {
  CHUNK_DELETE_DELAY_MS = MOD_RUNTIME_DEFAULTS.chunkDeleteDelayMs;
  DEFAULT_CHUNK_SIZE = MOD_RUNTIME_DEFAULTS.defaultChunkSize;
  DEFAULT_CHUNK_GRID_SIZE = MOD_RUNTIME_DEFAULTS.defaultChunkGridSize;
  DEFAULT_TILE_SIZE = MOD_RUNTIME_DEFAULTS.defaultTileSize;
  WALL_DENSITY_PERCENT = MOD_RUNTIME_DEFAULTS.wallDensityPercent;
  KEEP_PADDING_CHUNKS = MOD_RUNTIME_DEFAULTS.keepPaddingChunks;
  MOVEMENT_SPEED = MOD_RUNTIME_DEFAULTS.survivorMovementSpeed;
  ZOMBIE_MOVEMENT_SPEED = MOD_RUNTIME_DEFAULTS.zombieMovementSpeed;
  ZOMBIE_SPAWN_SCREEN_FRACTION_MIN = MOD_RUNTIME_DEFAULTS.zombieSpawnScreenFractionMin;
  ZOMBIE_SPAWN_SCREEN_FRACTION_MAX = MOD_RUNTIME_DEFAULTS.zombieSpawnScreenFractionMax;
  MOVABLE_ZONE_FRACTION = MOD_RUNTIME_DEFAULTS.movableZoneFraction;
  ENTITY_SIZE_TILE_FRACTION = MOD_RUNTIME_DEFAULTS.entitySizeTileFraction;
  SURVIVOR_MAX_HEARTS = MOD_RUNTIME_DEFAULTS.survivorMaxHearts;
  SURVIVOR_INVULNERABILITY_MS = MOD_RUNTIME_DEFAULTS.survivorInvulnerabilityMs;
  SURVIVOR_CONTACT_TILE_FRACTION = MOD_RUNTIME_DEFAULTS.survivorContactTileFraction;
  SURVIVOR_CONTACT_BOUNCE_DISTANCE = MOD_RUNTIME_DEFAULTS.survivorContactBounceDistance;
  POWERUP_SPAWN_MIN_MS = MOD_RUNTIME_DEFAULTS.powerupSpawnMinMs;
  POWERUP_SPAWN_MAX_MS = MOD_RUNTIME_DEFAULTS.powerupSpawnMaxMs;
  POWERUP_MAX_HELD = MOD_RUNTIME_DEFAULTS.powerupMaxHeld;
  POWERUP_PICKUP_TILE_FRACTION = MOD_RUNTIME_DEFAULTS.powerupPickupTileFraction;
  POWERUP_ACTIVATION_KEY = MOD_RUNTIME_DEFAULTS.powerupActivationKey;
  POWERUP_TYPE_PUSHBACK = MOD_RUNTIME_DEFAULTS.powerupTypePushback;
  POWERUP_TYPE_SLOW = MOD_RUNTIME_DEFAULTS.powerupTypeSlow;
  POWERUP_TYPE_SPEED = MOD_RUNTIME_DEFAULTS.powerupTypeSpeed;
  POWERUP_TYPE_SHIELD = MOD_RUNTIME_DEFAULTS.powerupTypeShield;
  POWERUP_SPEED_BOOST_MS = MOD_RUNTIME_DEFAULTS.powerupSpeedBoostMs;
  POWERUP_SLOW_MS = MOD_RUNTIME_DEFAULTS.powerupSlowMs;
  POWERUP_SHIELD_MS = MOD_RUNTIME_DEFAULTS.powerupShieldMs;
  SURVIVOR_SPEED_BOOST_MULTIPLIER = MOD_RUNTIME_DEFAULTS.survivorSpeedBoostMultiplier;
  ZOMBIE_SLOW_MULTIPLIER = MOD_RUNTIME_DEFAULTS.zombieSlowMultiplier;
  POWERUP_SLOW_RADIUS = MOD_RUNTIME_DEFAULTS.powerupSlowRadius;
  POWERUP_PUSHBACK_RADIUS = MOD_RUNTIME_DEFAULTS.powerupPushbackRadius;
  POWERUP_PUSHBACK_EDGE_PADDING = MOD_RUNTIME_DEFAULTS.powerupPushbackEdgePadding;
  POWERUP_SHIELD_RADIUS = MOD_RUNTIME_DEFAULTS.powerupShieldRadius;
  POWERUP_SHIELD_PUSH_DISTANCE = MOD_RUNTIME_DEFAULTS.powerupShieldPushDistance;
  POWERUP_PUSHBACK_VISUAL_MS = MOD_RUNTIME_DEFAULTS.powerupPushbackVisualMs;
  WORLD_SYNC_MIN_INTERVAL_MS = MOD_RUNTIME_DEFAULTS.worldSyncMinIntervalMs;
  LOS_RAY_RADIUS_TILES = MOD_RUNTIME_DEFAULTS.losRayRadiusTiles;
  NETWORK_BROADCAST_INTERVAL_MS = MOD_RUNTIME_DEFAULTS.networkBroadcastIntervalMs;
  REMOTE_ENTITY_BROADCAST_INTERVAL_MS = MOD_RUNTIME_DEFAULTS.remoteEntityBroadcastIntervalMs;
  ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS = MOD_RUNTIME_DEFAULTS.zombieSelfStateBroadcastIntervalMs;
  ZOMBIE_DRIFT_SNAP_DISTANCE = MOD_RUNTIME_DEFAULTS.zombieDriftSnapDistance;
  REMOTE_SMOOTHING_RATE = MOD_RUNTIME_DEFAULTS.remoteSmoothingRate;
  WORLD_OPEN_COLOR = MOD_RUNTIME_DEFAULTS.worldOpenColor;
  WORLD_WALL_COLOR = MOD_RUNTIME_DEFAULTS.worldWallColor;
  SURVIVOR_COLOR = MOD_RUNTIME_DEFAULTS.survivorColor;
  ZOMBIE_COLOR = MOD_RUNTIME_DEFAULTS.zombieColor;
  PUSHBACK_COLOR = MOD_RUNTIME_DEFAULTS.pushbackColor;
  SLOW_COLOR = MOD_RUNTIME_DEFAULTS.slowColor;
  SPEED_COLOR = MOD_RUNTIME_DEFAULTS.speedColor;
  SHIELD_COLOR = MOD_RUNTIME_DEFAULTS.shieldColor;
}

const runtimeConfigSetters = {
  chunkDeleteDelayMs(value) {
    CHUNK_DELETE_DELAY_MS = value;
  },
  defaultChunkSize(value) {
    DEFAULT_CHUNK_SIZE = value;
  },
  defaultChunkGridSize(value) {
    DEFAULT_CHUNK_GRID_SIZE = value;
  },
  defaultTileSize(value) {
    DEFAULT_TILE_SIZE = value;
  },
  wallDensityPercent(value) {
    WALL_DENSITY_PERCENT = value;
  },
  keepPaddingChunks(value) {
    KEEP_PADDING_CHUNKS = value;
  },
  survivorMovementSpeed(value) {
    MOVEMENT_SPEED = value;
  },
  zombieMovementSpeed(value) {
    ZOMBIE_MOVEMENT_SPEED = value;
  },
  zombieSpawnScreenFractionMin(value) {
    ZOMBIE_SPAWN_SCREEN_FRACTION_MIN = value;
  },
  zombieSpawnScreenFractionMax(value) {
    ZOMBIE_SPAWN_SCREEN_FRACTION_MAX = value;
  },
  movableZoneFraction(value) {
    MOVABLE_ZONE_FRACTION = value;
  },
  entitySizeTileFraction(value) {
    ENTITY_SIZE_TILE_FRACTION = value;
  },
  survivorMaxHearts(value) {
    SURVIVOR_MAX_HEARTS = value;
  },
  survivorInvulnerabilityMs(value) {
    SURVIVOR_INVULNERABILITY_MS = value;
  },
  survivorContactTileFraction(value) {
    SURVIVOR_CONTACT_TILE_FRACTION = value;
  },
  survivorContactBounceDistance(value) {
    SURVIVOR_CONTACT_BOUNCE_DISTANCE = value;
  },
  powerupSpawnMinMs(value) {
    POWERUP_SPAWN_MIN_MS = value;
  },
  powerupSpawnMaxMs(value) {
    POWERUP_SPAWN_MAX_MS = value;
  },
  powerupMaxHeld(value) {
    POWERUP_MAX_HELD = value;
  },
  powerupPickupTileFraction(value) {
    POWERUP_PICKUP_TILE_FRACTION = value;
  },
  powerupActivationKey(value) {
    POWERUP_ACTIVATION_KEY = value;
  },
  powerupTypePushback(value) {
    POWERUP_TYPE_PUSHBACK = value;
  },
  powerupTypeSlow(value) {
    POWERUP_TYPE_SLOW = value;
  },
  powerupTypeSpeed(value) {
    POWERUP_TYPE_SPEED = value;
  },
  powerupTypeShield(value) {
    POWERUP_TYPE_SHIELD = value;
  },
  powerupSpeedBoostMs(value) {
    POWERUP_SPEED_BOOST_MS = value;
  },
  powerupSlowMs(value) {
    POWERUP_SLOW_MS = value;
  },
  powerupShieldMs(value) {
    POWERUP_SHIELD_MS = value;
  },
  survivorSpeedBoostMultiplier(value) {
    SURVIVOR_SPEED_BOOST_MULTIPLIER = value;
  },
  zombieSlowMultiplier(value) {
    ZOMBIE_SLOW_MULTIPLIER = value;
  },
  powerupSlowRadius(value) {
    POWERUP_SLOW_RADIUS = value;
  },
  powerupPushbackRadius(value) {
    POWERUP_PUSHBACK_RADIUS = value;
  },
  powerupPushbackEdgePadding(value) {
    POWERUP_PUSHBACK_EDGE_PADDING = value;
  },
  powerupShieldRadius(value) {
    POWERUP_SHIELD_RADIUS = value;
  },
  powerupShieldPushDistance(value) {
    POWERUP_SHIELD_PUSH_DISTANCE = value;
  },
  powerupPushbackVisualMs(value) {
    POWERUP_PUSHBACK_VISUAL_MS = value;
  },
  worldSyncMinIntervalMs(value) {
    WORLD_SYNC_MIN_INTERVAL_MS = value;
  },
  losRayRadiusTiles(value) {
    LOS_RAY_RADIUS_TILES = value;
  },
  networkBroadcastIntervalMs(value) {
    NETWORK_BROADCAST_INTERVAL_MS = value;
  },
  remoteEntityBroadcastIntervalMs(value) {
    REMOTE_ENTITY_BROADCAST_INTERVAL_MS = value;
  },
  zombieSelfStateBroadcastIntervalMs(value) {
    ZOMBIE_SELF_STATE_BROADCAST_INTERVAL_MS = value;
  },
  zombieDriftSnapDistance(value) {
    ZOMBIE_DRIFT_SNAP_DISTANCE = value;
  },
  remoteSmoothingRate(value) {
    REMOTE_SMOOTHING_RATE = value;
  },
  worldOpenColor(value) {
    WORLD_OPEN_COLOR = value;
  },
  worldWallColor(value) {
    WORLD_WALL_COLOR = value;
  },
  survivorColor(value) {
    SURVIVOR_COLOR = value;
  },
  zombieColor(value) {
    ZOMBIE_COLOR = value;
  },
  pushbackColor(value) {
    PUSHBACK_COLOR = value;
  },
  slowColor(value) {
    SLOW_COLOR = value;
  },
  speedColor(value) {
    SPEED_COLOR = value;
  },
  shieldColor(value) {
    SHIELD_COLOR = value;
  },
};

export function refreshModRuntimeFromLocalConfig(userSettingsChanges = {}) {
  resetRuntimeConfigToDefaults();

  for (const [key, value] of Object.entries(userSettingsChanges)) {
    const setter = runtimeConfigSetters[key];

    if (typeof setter !== "function") {
      throw new TypeError(`Unknown user setting: ${key}`);
    }

    setter(value);
  }

  const localConfig = readLocalModConfig();

  for (const [key, value] of Object.entries(localConfig)) {
    if (value !== MOD_RUNTIME_DEFAULTS[key]) {
      runtimeConfigSetters[key](value);
    }
  }
}

export function createModRuntimeChanges() {
  const runtimeConfig = readRuntimeConfig();
  const changes = {};

  for (const [key, defaultValue] of Object.entries(MOD_RUNTIME_DEFAULTS)) {
    if (runtimeConfig[key] !== defaultValue) {
      changes[key] = runtimeConfig[key];
    }
  }

  return changes;
}

export function applyModRuntimeChanges(changes) {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
    throw new TypeError("Mod runtime changes must be an object");
  }

  for (const [key, value] of Object.entries(changes)) {
    const setter = runtimeConfigSetters[key];

    if (typeof setter !== "function") {
      throw new TypeError(`Unknown mod runtime setting: ${key}`);
    }

    if (typeof value !== typeof MOD_RUNTIME_DEFAULTS[key]) {
      throw new TypeError(`Invalid mod runtime value for ${key}`);
    }

    if (typeof value === "number" && !Number.isFinite(value)) {
      throw new TypeError(`Invalid mod runtime value for ${key}`);
    }
  }

  resetRuntimeConfigToDefaults();

  for (const [key, value] of Object.entries(changes)) {
    runtimeConfigSetters[key](value);
  }
}
