const POWERUP_SLOT_ICONS = {
  pushback: "↔",
  slow: "❄",
  speed: "⚡",
  shield: "🛡",
};

export function updateHeartsHud(heartElements, hearts) {
  heartElements.forEach((heartElement, index) => {
    if (index < hearts) {
      heartElement.classList.remove("heart-lost");
      return;
    }

    heartElement.classList.add("heart-lost");
  });
}

export function updateInventoryHud(powerUpSlots, slotTypes) {
  powerUpSlots.forEach((slot, index) => {
    const type = slotTypes[index] || "";
    slot.dataset.type = type;
    slot.textContent = POWERUP_SLOT_ICONS[type] || "";
  });
}

export function updateEffectsHud(effectTimers, activeEffects) {
  effectTimers.forEach((timer) => {
    const active = activeEffects.find(
      (effect) => effect.type === timer.dataset.effect,
    );

    if (!active) {
      timer.hidden = true;
      return;
    }

    timer.hidden = false;
    const fill = timer.querySelector(".effect-bar-fill");
    fill.style.width = `${Math.max(0, Math.min(1, active.remainingFraction)) * 100}%`;
  });
}
