function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function resolveHooks() {
  if (!isRecord(window.ChatSurvivorsModHooks)) {
    return null;
  }

  return window.ChatSurvivorsModHooks;
}

export function emitModHook(hookName, payload) {
  const hooks = resolveHooks();

  if (!hooks) {
    return;
  }

  const hook = hooks[hookName];

  if (typeof hook !== "function") {
    return;
  }

  try {
    hook(payload);
  } catch (error) {
    console.error(`[mods] Hook "${hookName}" failed`, error);
  }
}
