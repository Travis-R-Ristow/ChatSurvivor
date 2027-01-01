export function updatePauseUi(elements, state) {
  const isPausedGame = state.isInGame && state.isPaused;

  elements.pauseOverlay.hidden = !isPausedGame;
  elements.pauseResumeButton.hidden = !(isPausedGame && state.activeRole === "survivor");
  elements.pauseResyncButton.hidden = !(isPausedGame && state.activeRole === "survivor");
  elements.pauseLeaveButton.hidden = !isPausedGame;
  elements.pauseToggleButton.hidden = !(state.isInGame && state.activeRole === "survivor");

  if (isPausedGame) {
    elements.pauseTitle.textContent = "Paused";

    if (state.activeRole === "survivor") {
      elements.pauseSubtitle.textContent = "Press Resume or Esc to continue";
    } else {
      elements.pauseSubtitle.textContent = "Waiting for host to resume the game.";
    }
  }

  if (isPausedGame) {
    elements.pauseToggleButton.textContent = "▶";
    elements.pauseToggleButton.setAttribute("aria-label", "Resume game");
    elements.pauseToggleButton.title = "Resume game";
  } else {
    elements.pauseToggleButton.textContent = "⏸";
    elements.pauseToggleButton.setAttribute("aria-label", "Pause game");
    elements.pauseToggleButton.title = "Pause game";
  }
}
