function isValidJoinCode(joinCode) {
  return /^\d{6}$/.test(joinCode);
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

  const copyTarget = document.createElement("textarea");
  copyTarget.value = text;
  copyTarget.setAttribute("readonly", "readonly");
  copyTarget.style.position = "absolute";
  copyTarget.style.left = "-9999px";
  document.body.append(copyTarget);
  copyTarget.select();
  const copied = document.execCommand("copy");
  copyTarget.remove();
  return copied;
}

function createZombieShareLink(joinCode) {
  const shareUrl = new URL(window.location.href);
  shareUrl.searchParams.set("role", "zombie");
  shareUrl.searchParams.set("join", joinCode);
  return shareUrl.toString();
}

export function createRoomCodeUiController(roomCodeLabel, roomCodeValue) {
  let roomCodeLabelResetTimeout;

  function setRoomCodeLabelText(text) {
    if (!roomCodeLabel) {
      return;
    }

    if (roomCodeLabelResetTimeout) {
      clearTimeout(roomCodeLabelResetTimeout);
    }

    roomCodeLabel.textContent = text;

    roomCodeLabelResetTimeout = setTimeout(() => {
      roomCodeLabel.textContent = "Join Code";
      roomCodeLabelResetTimeout = undefined;
    }, 1400);
  }

  function getCurrentJoinCode(activeJoinCode) {
    if (isValidJoinCode(activeJoinCode)) {
      return activeJoinCode;
    }

    const parsedValue = roomCodeValue.textContent.replace(/\D/g, "");

    if (isValidJoinCode(parsedValue)) {
      return parsedValue;
    }

    return null;
  }

  async function copyJoinCode(activeJoinCode) {
    const joinCode = getCurrentJoinCode(activeJoinCode);

    if (!joinCode) {
      setRoomCodeLabelText("Code unavailable");
      return false;
    }

    const copied = await copyTextToClipboard(joinCode);

    if (!copied) {
      setRoomCodeLabelText("Copy failed");
      return false;
    }

    setRoomCodeLabelText("Code copied");
    return true;
  }

  async function copyShareLink(activeJoinCode) {
    const joinCode = getCurrentJoinCode(activeJoinCode);

    if (!joinCode) {
      setRoomCodeLabelText("Code unavailable");
      return false;
    }

    const shareLink = createZombieShareLink(joinCode);
    const copied = await copyTextToClipboard(shareLink);

    if (!copied) {
      setRoomCodeLabelText("Share failed");
      return false;
    }

    setRoomCodeLabelText("Share copied");
    return true;
  }

  function reset() {
    if (roomCodeLabelResetTimeout) {
      clearTimeout(roomCodeLabelResetTimeout);
      roomCodeLabelResetTimeout = undefined;
    }

    if (roomCodeLabel) {
      roomCodeLabel.textContent = "Join Code";
    }
  }

  return {
    isValidJoinCode,
    copyJoinCode,
    copyShareLink,
    reset,
  };
}
