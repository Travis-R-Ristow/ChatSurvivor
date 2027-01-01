import {
  USER_SETTING_FIELDS,
  createDefaultUserSettings,
  parseUserSettingsImport,
  saveUserSettings,
  serializeUserSettings,
  validateUserSettingsProfile,
} from "./user-settings.js";

function setToast(toast, message, tone) {
  toast.textContent = message;
  toast.dataset.tone = tone;
  toast.hidden = false;
}

function getFieldValue(form, field) {
  const input = form.elements.namedItem(field.key);

  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`Settings control "${field.key}" is unavailable.`);
  }

  if (field.type === "color") {
    return input.value;
  }

  if (!Number.isFinite(input.valueAsNumber)) {
    throw new Error(`${field.label} must contain a number.`);
  }

  const clamped = clampNumericValue(field, input.valueAsNumber);
  input.value = String(clamped);
  return clamped;
}

function clampNumericValue(field, value) {
  const clamped = Math.min(field.max, Math.max(field.min, value));
  const stepOffset = Math.round((clamped - field.min) / field.step);
  return Math.min(field.max, field.min + stepOffset * field.step);
}

function createFieldElement(field) {
  const wrapper = document.createElement("div");
  wrapper.className = "settings-field";

  const header = document.createElement("span");
  header.className = "settings-field-header";

  const label = document.createElement("label");
  label.className = "settings-field-label";
  label.textContent = field.label;
  header.append(label);

  const slider = document.createElement("input");
  slider.id = `user-setting-${field.key}`;

  if (field.type === "color") {
    slider.type = "color";
    slider.name = field.key;
    label.htmlFor = slider.id;
    wrapper.classList.add("settings-color-field");
  } else {
    slider.type = "range";
    slider.min = String(field.min);
    slider.max = String(field.max);
    slider.step = String(field.step);
    slider.setAttribute("aria-label", `${field.label} slider`);
    label.htmlFor = slider.id;

    const numberInput = document.createElement("input");
    numberInput.name = field.key;
    numberInput.id = `user-setting-${field.key}-number`;
    numberInput.type = "number";
    numberInput.min = String(field.min);
    numberInput.max = String(field.max);
    numberInput.step = String(field.step);
    numberInput.inputMode = "decimal";
    numberInput.className = "settings-number-input";
    numberInput.setAttribute("aria-label", `${field.label} value`);

    const unit = document.createElement("span");
    unit.className = "settings-field-unit";
    unit.textContent = field.unit;
    header.append(numberInput, unit);

    slider.addEventListener("input", () => {
      numberInput.value = slider.value;
    });
    numberInput.addEventListener("change", () => {
      if (!Number.isFinite(numberInput.valueAsNumber)) {
        numberInput.value = slider.value;
        return;
      }

      const clamped = clampNumericValue(field, numberInput.valueAsNumber);
      numberInput.value = String(clamped);
      slider.value = String(clamped);
    });
    numberInput.addEventListener("keydown", (event) => {
      if (event.key !== "Enter") {
        return;
      }

      event.preventDefault();
      numberInput.dispatchEvent(new Event("change", { bubbles: true }));
      const numericInputs = Array.from(
        numberInput.form.querySelectorAll(".settings-number-input:not(:disabled)"),
      );
      const nextInputIndex = numericInputs.indexOf(numberInput) + 1;
      numericInputs[nextInputIndex]?.focus();
      numericInputs[nextInputIndex]?.select();
    });
  }

  wrapper.append(header, slider);
  return wrapper;
}

function buildFields(container) {
  for (const field of USER_SETTING_FIELDS) {
    container.append(createFieldElement(field));
  }
}

function setFieldsDisabled(container, disabled) {
  container.classList.toggle("disabled", disabled);

  for (const input of container.querySelectorAll("input")) {
    input.disabled = disabled;
  }
}

export function createSettingsUi(options) {
  const form = options.form;
  const fieldsContainer = options.fieldsContainer;
  const useDefaultsInput = options.useDefaultsInput;
  const toast = options.toast;
  const importInput = options.importInput;
  let activeProfile = options.initialProfile;

  buildFields(fieldsContainer);

  function getDraftProfile() {
    const values = {};

    for (const field of USER_SETTING_FIELDS) {
      values[field.key] = getFieldValue(form, field);
    }

    return validateUserSettingsProfile({
      version: activeProfile.version,
      useDefaults: useDefaultsInput.checked,
      values,
    });
  }

  function populate(profile) {
    const validated = validateUserSettingsProfile(profile);
    useDefaultsInput.checked = validated.useDefaults;

    for (const field of USER_SETTING_FIELDS) {
      const input = form.elements.namedItem(field.key);

      if (!(input instanceof HTMLInputElement)) {
        continue;
      }

      const value = validated.values[field.key];
      input.value = String(value);

      if (field.type !== "color") {
        const slider = form.querySelector(`#user-setting-${field.key}`);

        if (slider instanceof HTMLInputElement) {
          slider.value = String(value);
        }
      }
    }

    setFieldsDisabled(fieldsContainer, validated.useDefaults);
  }

  function showError(error) {
    const message = error instanceof Error ? error.message : String(error);
    setToast(toast, message, "error");
  }

  function open() {
    populate(activeProfile);
    toast.hidden = true;
    options.dialog.showModal();
  }

  function close() {
    if (!options.dialog.open) {
      return;
    }

    options.dialog.close();
    options.openButton.focus();
  }

  options.openButton.addEventListener("click", open);
  options.closeButton.addEventListener("click", close);
  options.dialog.addEventListener("click", (event) => {
    if (event.target === options.dialog) {
      close();
    }
  });

  useDefaultsInput.addEventListener("change", () => {
    setFieldsDisabled(fieldsContainer, useDefaultsInput.checked);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    try {
      activeProfile = saveUserSettings(options.storage, getDraftProfile());
      options.onApply(activeProfile);
      close();
    } catch (error) {
      showError(error);
    }
  });

  options.importButton.addEventListener("click", () => {
    importInput.click();
  });

  importInput.addEventListener("change", async () => {
    const file = importInput.files?.[0];

    if (!file) {
      return;
    }

    try {
      const importedProfile = parseUserSettingsImport(await file.text());
      populate(importedProfile);
      setToast(toast, "Settings imported. Apply to save this profile.", "success");
    } catch (error) {
      showError(error);
    } finally {
      importInput.value = "";
    }
  });

  options.exportButton.addEventListener("click", () => {
    try {
      const exportText = serializeUserSettings(getDraftProfile());
      const exportBlob = new Blob([exportText], { type: "application/json" });
      const exportUrl = URL.createObjectURL(exportBlob);
      const downloadLink = document.createElement("a");
      downloadLink.href = exportUrl;
      downloadLink.download = "chat-survivors-settings.json";
      downloadLink.click();
      URL.revokeObjectURL(exportUrl);
    } catch (error) {
      showError(error);
    }
  });

  populate(activeProfile);

  return {
    close,
    open,
    setProfile(profile) {
      activeProfile = validateUserSettingsProfile(profile ?? createDefaultUserSettings());
      populate(activeProfile);
    },
  };
}
