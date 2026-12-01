(function (root, factory) {
  const keyCodes =
    root.PadPlayKeyCodes ||
    (typeof require === 'function' ? require('./key-codes.js') : null);
  const api = factory(keyCodes);
  root.PadPlayMapperEngine = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self, function (KeyCodes) {
  'use strict';

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  /**
   * Applies radial deadzone and rescales remaining magnitude to [0, 1].
   */
  function applyRadialDeadzone(rawX, rawY, deadzone) {
    const x = Number.isFinite(rawX) ? rawX : 0;
    const y = Number.isFinite(rawY) ? rawY : 0;
    const dz = clamp(Number.isFinite(deadzone) ? deadzone : 0.22, 0.02, 0.85);
    const mag = Math.hypot(x, y);
    if (mag <= dz) {
      return { x: 0, y: 0, magnitude: 0 };
    }
    const scaledMag = clamp((mag - dz) / (1 - dz), 0, 1);
    const nx = (x / mag) * scaledMag;
    const ny = (y / mag) * scaledMag;
    return { x: nx, y: ny, magnitude: scaledMag };
  }

  function evaluateStickKeys(stickConfig, rawX, rawY, deadzone, desiredMap) {
    if (!stickConfig || stickConfig.mode !== 'keys') return;
    const { x, y } = applyRadialDeadzone(rawX, rawY, deadzone);
    // Directional threshold after deadzone rescaling
    const dirThreshold = 0.35;
    if (y < -dirThreshold && stickConfig.up) {
      desiredMap.set(KeyCodes.bindingActionId(stickConfig.up), stickConfig.up);
    }
    if (y > dirThreshold && stickConfig.down) {
      desiredMap.set(KeyCodes.bindingActionId(stickConfig.down), stickConfig.down);
    }
    if (x < -dirThreshold && stickConfig.left) {
      desiredMap.set(KeyCodes.bindingActionId(stickConfig.left), stickConfig.left);
    }
    if (x > dirThreshold && stickConfig.right) {
      desiredMap.set(KeyCodes.bindingActionId(stickConfig.right), stickConfig.right);
    }
  }

  function evaluateStickMouse(stickConfig, rawX, rawY, deadzone, sensitivity, dtSeconds) {
    if (!stickConfig || (stickConfig.mode !== 'mouse' && stickConfig.mode !== 'pointer_lock')) {
      return null;
    }
    const { x, y, magnitude } = applyRadialDeadzone(rawX, rawY, deadzone);
    if (magnitude === 0) return null;

    // Gentle non-linear response curve for fine aim + fast turns
    const curved = Math.pow(magnitude, 1.35) / magnitude;
    const speedPxPerSec = (Number.isFinite(sensitivity) ? sensitivity : 14) * 65;
    const dt = clamp(Number.isFinite(dtSeconds) ? dtSeconds : 1 / 60, 0.001, 0.05);
    const dx = x * curved * speedPxPerSec * dt;
    const dy = y * curved * speedPxPerSec * dt;

    return {
      dx,
      dy,
      mode: stickConfig.mode
    };
  }

  function createMapperSession() {
    /** @type {Map<string, object>} */
    const activeBindings = new Map();

    function update(gamepad, profile, dtSeconds) {
      if (!gamepad || !profile) {
        return {
          actionsToPress: [],
          actionsToRelease: [],
          mouseDelta: null
        };
      }

      const deadzone = Number.isFinite(profile.deadzone) ? profile.deadzone : 0.22;
      const triggerThreshold = Number.isFinite(profile.triggerThreshold)
        ? profile.triggerThreshold
        : 0.35;
      const mouseSensitivity = Number.isFinite(profile.mouseSensitivity)
        ? profile.mouseSensitivity
        : 14;

      /** @type {Map<string, object>} */
      const desired = new Map();

      // 1. Standard & extra buttons
      const buttons = gamepad.buttons || [];
      const buttonMap = profile.buttons || {};
      for (const [idxStr, binding] of Object.entries(buttonMap)) {
        if (!binding) continue;
        const idx = Number(idxStr);
        const btn = buttons[idx];
        if (!btn) continue;
        const isDown = Boolean(btn.pressed) || (typeof btn.value === 'number' && btn.value >= triggerThreshold);
        if (isDown) {
          const actionId = KeyCodes.bindingActionId(binding);
          if (actionId) desired.set(actionId, binding);
        }
      }

      // 2. Custom axes (helpful for non-standard gamepads)
      const axes = gamepad.axes || [];
      const customAxes = Array.isArray(profile.customAxes) ? profile.customAxes : [];
      for (const rule of customAxes) {
        if (!rule || !rule.binding) continue;
        const val = axes[rule.axis];
        if (typeof val !== 'number') continue;
        const thresh = Number.isFinite(rule.threshold) ? rule.threshold : 0.5;
        const triggered = rule.direction < 0 ? val <= -thresh : val >= thresh;
        if (triggered) {
          const actionId = KeyCodes.bindingActionId(rule.binding);
          if (actionId) desired.set(actionId, rule.binding);
        }
      }

      // 3. Left & Right sticks (keys mode)
      evaluateStickKeys(profile.leftStick, axes[0], axes[1], deadzone, desired);
      evaluateStickKeys(profile.rightStick, axes[2], axes[3], deadzone, desired);

      // 4. Left & Right sticks (mouse mode — prefer rightStick if both set)
      let mouseDelta =
        evaluateStickMouse(profile.rightStick, axes[2], axes[3], deadzone, mouseSensitivity, dtSeconds) ||
        evaluateStickMouse(profile.leftStick, axes[0], axes[1], deadzone, mouseSensitivity, dtSeconds);

      // 5. Diff activeBindings vs desired
      const actionsToPress = [];
      const actionsToRelease = [];

      for (const [actionId, binding] of activeBindings.entries()) {
        if (!desired.has(actionId)) {
          actionsToRelease.push({ actionId, binding });
          activeBindings.delete(actionId);
        }
      }

      for (const [actionId, binding] of desired.entries()) {
        if (!activeBindings.has(actionId)) {
          activeBindings.set(actionId, binding);
          actionsToPress.push({ actionId, binding });
        }
      }

      return {
        actionsToPress,
        actionsToRelease,
        mouseDelta
      };
    }

    function releaseAll() {
      const actionsToRelease = [];
      for (const [actionId, binding] of activeBindings.entries()) {
        actionsToRelease.push({ actionId, binding });
      }
      activeBindings.clear();
      return actionsToRelease;
    }

    function getActiveActionIds() {
      return Array.from(activeBindings.keys());
    }

    return {
      update,
      releaseAll,
      getActiveActionIds
    };
  }

  return {
    applyRadialDeadzone,
    createMapperSession
  };
});
