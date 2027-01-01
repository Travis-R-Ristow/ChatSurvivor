import { MOD_RUNTIME_DEFAULTS } from "./mod-runtime-defaults.js";

const STORAGE_KEY = "chat-survivors:user-settings";
const PROFILE_VERSION = 1;
const MAX_IMPORT_BYTES = 64 * 1024;
const HEX_COLOR_PATTERN = /^#[0-9a-f]{6}$/i;

export const USER_SETTING_FIELDS = Object.freeze([
  {
    key: "survivorMovementSpeed",
    label: "Survivor speed",
    unit: "units/sec",
    min: 100,
    max: 600,
    step: 10,
  },
  {
    key: "zombieMovementSpeed",
    label: "Zombie speed",
    unit: "units/sec",
    min: 80,
    max: 600,
    step: 10,
  },
  {
    key: "survivorSyncRateHz",
    label: "Survivor sync rate",
    unit: "Hz",
    min: 10,
    max: 100,
    step: 1,
    runtimeKey: "networkBroadcastIntervalMs",
    runtimeTransform: (value) => 1000 / value,
    defaultTransform: (value) => Math.round(1000 / value),
  },
  {
    key: "remoteZombieSyncRateHz",
    label: "Remote zombie sync rate",
    unit: "Hz",
    min: 5,
    max: 60,
    step: 1,
    runtimeKey: "remoteEntityBroadcastIntervalMs",
    runtimeTransform: (value) => 1000 / value,
    defaultTransform: (value) => Math.round(1000 / value),
  },
  {
    key: "zombieSelfSyncRateHz",
    label: "Zombie self-sync rate",
    unit: "Hz",
    min: 10,
    max: 100,
    step: 1,
    runtimeKey: "zombieSelfStateBroadcastIntervalMs",
    runtimeTransform: (value) => 1000 / value,
    defaultTransform: (value) => Math.round(1000 / value),
  },
  {
    key: "worldSyncMinIntervalMs",
    label: "World sync interval",
    unit: "ms",
    min: 40,
    max: 500,
    step: 10,
  },
  {
    key: "remoteSmoothingRate",
    label: "Remote smoothing",
    unit: "strength",
    min: 2,
    max: 40,
    step: 1,
  },
  {
    key: "worldOpenColor",
    label: "Open world color",
    type: "color",
  },
  {
    key: "worldWallColor",
    label: "Wall color",
    type: "color",
  },
  {
    key: "survivorColor",
    label: "Survivor color",
    type: "color",
  },
  {
    key: "zombieColor",
    label: "Zombie color",
    type: "color",
  },
  {
    key: "pushbackColor",
    label: "Pushback color",
    type: "color",
  },
  {
    key: "slowColor",
    label: "Slow color",
    type: "color",
  },
  {
    key: "speedColor",
    label: "Speed color",
    type: "color",
  },
  {
    key: "shieldColor",
    label: "Shield color",
    type: "color",
  },
]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function createDefaultValues() {
  const values = {};

  for (const field of USER_SETTING_FIELDS) {
    const runtimeDefault = MOD_RUNTIME_DEFAULTS[field.runtimeKey ?? field.key];
    values[field.key] = field.defaultTransform
      ? field.defaultTransform(runtimeDefault)
      : runtimeDefault;
  }

  return values;
}

export function createDefaultUserSettings() {
  return {
    version: PROFILE_VERSION,
    useDefaults: true,
    values: createDefaultValues(),
  };
}

function validateSettingValue(field, value) {
  if (field.type === "color") {
    if (typeof value !== "string" || !HEX_COLOR_PATTERN.test(value)) {
      throw new Error(`${field.label} must be a six-digit hex color.`);
    }

    return value.toLowerCase();
  }

  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${field.label} must be a number.`);
  }

  if (value < field.min || value > field.max) {
    throw new Error(`${field.label} must be between ${field.min} and ${field.max}.`);
  }

  return value;
}

export function validateUserSettingsProfile(value) {
  if (!isRecord(value)) {
    throw new Error("Settings import must contain a JSON object.");
  }

  if (value.version !== PROFILE_VERSION) {
    throw new Error(`Unsupported settings version. Expected ${PROFILE_VERSION}.`);
  }

  if (typeof value.useDefaults !== "boolean") {
    throw new Error("Settings field \"useDefaults\" must be true or false.");
  }

  if (!isRecord(value.values)) {
    throw new Error("Settings field \"values\" must contain a settings object.");
  }

  const expectedKeys = USER_SETTING_FIELDS.map((field) => field.key);
  const values = {};
  const normalizedValueSource = { ...value.values };

  const migratedRateFields = [
    ["networkBroadcastIntervalMs", "survivorSyncRateHz"],
    ["remoteEntityBroadcastIntervalMs", "remoteZombieSyncRateHz"],
    ["zombieSelfStateBroadcastIntervalMs", "zombieSelfSyncRateHz"],
  ];

  for (const [legacyKey, currentKey] of migratedRateFields) {
    if (Object.hasOwn(normalizedValueSource, currentKey)) {
      delete normalizedValueSource[legacyKey];
      continue;
    }

    const legacyValue = normalizedValueSource[legacyKey];

    if (typeof legacyValue === "number" && Number.isFinite(legacyValue) && legacyValue > 0) {
      normalizedValueSource[currentKey] = Math.round(1000 / legacyValue);
    }

    delete normalizedValueSource[legacyKey];
  }

  const normalizedProvidedKeys = Object.keys(normalizedValueSource);

  for (const key of normalizedProvidedKeys) {
    if (!expectedKeys.includes(key)) {
      throw new Error(`Unknown setting "${key}".`);
    }
  }

  for (const field of USER_SETTING_FIELDS) {
    if (!Object.hasOwn(normalizedValueSource, field.key)) {
      throw new Error(`Missing setting "${field.key}".`);
    }

    values[field.key] = validateSettingValue(field, normalizedValueSource[field.key]);
  }

  return {
    version: PROFILE_VERSION,
    useDefaults: value.useDefaults,
    values,
  };
}

export function parseUserSettingsImport(text) {
  if (typeof text !== "string" || text.length > MAX_IMPORT_BYTES) {
    throw new Error("Settings file is too large.");
  }

  let parsed;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Settings file is not valid JSON.");
  }

  return validateUserSettingsProfile(parsed);
}

export function serializeUserSettings(profile) {
  return JSON.stringify(validateUserSettingsProfile(profile), null, 2);
}

export function loadUserSettings(storage) {
  let savedText;

  try {
    savedText = storage.getItem(STORAGE_KEY);
  } catch {
    throw new Error("Browser storage is unavailable. Settings cannot be saved.");
  }

  if (!savedText) {
    return createDefaultUserSettings();
  }

  try {
    return parseUserSettingsImport(savedText);
  } catch (error) {
    throw new Error(`Saved settings are invalid: ${error.message}`);
  }
}

export function saveUserSettings(storage, profile) {
  const validated = validateUserSettingsProfile(profile);

  try {
    storage.setItem(STORAGE_KEY, serializeUserSettings(validated));
  } catch {
    throw new Error("Browser storage is unavailable. Settings were not saved.");
  }

  return validated;
}

export function createActiveSettingsChanges(profile) {
  const validated = validateUserSettingsProfile(profile);

  if (validated.useDefaults) {
    return {};
  }

  const changes = {};

  for (const field of USER_SETTING_FIELDS) {
    const runtimeValue = field.runtimeTransform
      ? field.runtimeTransform(validated.values[field.key])
      : validated.values[field.key];
    changes[field.runtimeKey ?? field.key] = runtimeValue;
  }

  return changes;
}
