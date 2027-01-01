function isValidTone(tone) {
  return tone === "error" || tone === "info";
}

export function createToastController(container) {
  let dismissTimeout;

  function clearDismissTimeout() {
    if (!dismissTimeout) {
      return;
    }

    clearTimeout(dismissTimeout);
    dismissTimeout = undefined;
  }

  function hide() {
    if (!container) {
      return;
    }

    clearDismissTimeout();
    container.hidden = true;
    container.textContent = "";
    container.classList.remove("toast-error", "toast-info");
  }

  function show(message, options) {
    if (!container || typeof message !== "string" || message.length === 0) {
      return;
    }

    clearDismissTimeout();
    const tone = isValidTone(options?.tone) ? options.tone : "info";
    const autoDismissMs = Number.isFinite(options?.autoDismissMs)
      ? Math.max(0, Math.floor(options.autoDismissMs))
      : 0;
    container.hidden = false;
    container.textContent = message;
    container.classList.remove("toast-error", "toast-info");
    container.classList.add(tone === "error" ? "toast-error" : "toast-info");

    if (autoDismissMs > 0) {
      dismissTimeout = setTimeout(() => {
        hide();
      }, autoDismissMs);
    }
  }

  return {
    show,
    hide,
  };
}
