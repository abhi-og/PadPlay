(function (root, factory) {
  const api = factory();
  root.PadPlayKeyCodes = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self, function () {
  'use strict';

  const STANDARD_BUTTON_SLOTS = [
    { index: 0, id: 'btn_0', name: 'A / Cross', short: 'A', group: 'face' },
    { index: 1, id: 'btn_1', name: 'B / Circle', short: 'B', group: 'face' },
    { index: 2, id: 'btn_2', name: 'X / Square', short: 'X', group: 'face' },
    { index: 3, id: 'btn_3', name: 'Y / Triangle', short: 'Y', group: 'face' },
    { index: 4, id: 'btn_4', name: 'LB / L1', short: 'LB', group: 'shoulder' },
    { index: 5, id: 'btn_5', name: 'RB / R1', short: 'RB', group: 'shoulder' },
    { index: 6, id: 'btn_6', name: 'LT / L2', short: 'LT', group: 'shoulder' },
    { index: 7, id: 'btn_7', name: 'RT / R2', short: 'RT', group: 'shoulder' },
    { index: 8, id: 'btn_8', name: 'Back / Select', short: 'Select', group: 'center' },
    { index: 9, id: 'btn_9', name: 'Start / Menu', short: 'Start', group: 'center' },
    { index: 10, id: 'btn_10', name: 'L3 (Left Stick)', short: 'L3', group: 'stick' },
    { index: 11, id: 'btn_11', name: 'R3 (Right Stick)', short: 'R3', group: 'stick' },
    { index: 12, id: 'btn_12', name: 'D-Pad Up', short: 'Up', group: 'dpad' },
    { index: 13, id: 'btn_13', name: 'D-Pad Down', short: 'Down', group: 'dpad' },
    { index: 14, id: 'btn_14', name: 'D-Pad Left', short: 'Left', group: 'dpad' },
    { index: 15, id: 'btn_15', name: 'D-Pad Right', short: 'Right', group: 'dpad' },
    { index: 16, id: 'btn_16', name: 'Home / Guide', short: 'Home', group: 'center' }
  ];

  const KEY_CATALOG = {
    // Letters
    KeyA: { type: 'key', code: 'KeyA', key: 'a', keyCode: 65, label: 'A' },
    KeyB: { type: 'key', code: 'KeyB', key: 'b', keyCode: 66, label: 'B' },
    KeyC: { type: 'key', code: 'KeyC', key: 'c', keyCode: 67, label: 'C' },
    KeyD: { type: 'key', code: 'KeyD', key: 'd', keyCode: 68, label: 'D' },
    KeyE: { type: 'key', code: 'KeyE', key: 'e', keyCode: 69, label: 'E' },
    KeyF: { type: 'key', code: 'KeyF', key: 'f', keyCode: 70, label: 'F' },
    KeyG: { type: 'key', code: 'KeyG', key: 'g', keyCode: 71, label: 'G' },
    KeyH: { type: 'key', code: 'KeyH', key: 'h', keyCode: 72, label: 'H' },
    KeyI: { type: 'key', code: 'KeyI', key: 'i', keyCode: 73, label: 'I' },
    KeyJ: { type: 'key', code: 'KeyJ', key: 'j', keyCode: 74, label: 'J' },
    KeyK: { type: 'key', code: 'KeyK', key: 'k', keyCode: 75, label: 'K' },
    KeyL: { type: 'key', code: 'KeyL', key: 'l', keyCode: 76, label: 'L' },
    KeyM: { type: 'key', code: 'KeyM', key: 'm', keyCode: 77, label: 'M' },
    KeyN: { type: 'key', code: 'KeyN', key: 'n', keyCode: 78, label: 'N' },
    KeyO: { type: 'key', code: 'KeyO', key: 'o', keyCode: 79, label: 'O' },
    KeyP: { type: 'key', code: 'KeyP', key: 'p', keyCode: 80, label: 'P' },
    KeyQ: { type: 'key', code: 'KeyQ', key: 'q', keyCode: 81, label: 'Q' },
    KeyR: { type: 'key', code: 'KeyR', key: 'r', keyCode: 82, label: 'R' },
    KeyS: { type: 'key', code: 'KeyS', key: 's', keyCode: 83, label: 'S' },
    KeyT: { type: 'key', code: 'KeyT', key: 't', keyCode: 84, label: 'T' },
    KeyU: { type: 'key', code: 'KeyU', key: 'u', keyCode: 85, label: 'U' },
    KeyV: { type: 'key', code: 'KeyV', key: 'v', keyCode: 86, label: 'V' },
    KeyW: { type: 'key', code: 'KeyW', key: 'w', keyCode: 87, label: 'W' },
    KeyX: { type: 'key', code: 'KeyX', key: 'x', keyCode: 88, label: 'X' },
    KeyY: { type: 'key', code: 'KeyY', key: 'y', keyCode: 89, label: 'Y' },
    KeyZ: { type: 'key', code: 'KeyZ', key: 'z', keyCode: 90, label: 'Z' },

    // Digits
    Digit0: { type: 'key', code: 'Digit0', key: '0', keyCode: 48, label: '0' },
    Digit1: { type: 'key', code: 'Digit1', key: '1', keyCode: 49, label: '1' },
    Digit2: { type: 'key', code: 'Digit2', key: '2', keyCode: 50, label: '2' },
    Digit3: { type: 'key', code: 'Digit3', key: '3', keyCode: 51, label: '3' },
    Digit4: { type: 'key', code: 'Digit4', key: '4', keyCode: 52, label: '4' },
    Digit5: { type: 'key', code: 'Digit5', key: '5', keyCode: 53, label: '5' },
    Digit6: { type: 'key', code: 'Digit6', key: '6', keyCode: 54, label: '6' },
    Digit7: { type: 'key', code: 'Digit7', key: '7', keyCode: 55, label: '7' },
    Digit8: { type: 'key', code: 'Digit8', key: '8', keyCode: 56, label: '8' },
    Digit9: { type: 'key', code: 'Digit9', key: '9', keyCode: 57, label: '9' },

    // Arrows
    ArrowUp: { type: 'key', code: 'ArrowUp', key: 'ArrowUp', keyCode: 38, label: 'Up Arrow' },
    ArrowDown: { type: 'key', code: 'ArrowDown', key: 'ArrowDown', keyCode: 40, label: 'Down Arrow' },
    ArrowLeft: { type: 'key', code: 'ArrowLeft', key: 'ArrowLeft', keyCode: 37, label: 'Left Arrow' },
    ArrowRight: { type: 'key', code: 'ArrowRight', key: 'ArrowRight', keyCode: 39, label: 'Right Arrow' },

    // Modifiers & Special
    Space: { type: 'key', code: 'Space', key: ' ', keyCode: 32, label: 'Space' },
    Enter: { type: 'key', code: 'Enter', key: 'Enter', keyCode: 13, label: 'Enter' },
    Escape: { type: 'key', code: 'Escape', key: 'Escape', keyCode: 27, label: 'Esc' },
    Tab: { type: 'key', code: 'Tab', key: 'Tab', keyCode: 9, label: 'Tab' },
    Backspace: { type: 'key', code: 'Backspace', key: 'Backspace', keyCode: 8, label: 'Backspace' },
    ShiftLeft: { type: 'key', code: 'ShiftLeft', key: 'Shift', keyCode: 16, label: 'Shift' },
    ShiftRight: { type: 'key', code: 'ShiftRight', key: 'Shift', keyCode: 16, label: 'R-Shift' },
    ControlLeft: { type: 'key', code: 'ControlLeft', key: 'Control', keyCode: 17, label: 'Ctrl' },
    AltLeft: { type: 'key', code: 'AltLeft', key: 'Alt', keyCode: 18, label: 'Alt' },

    // Mouse actions
    MouseLeft: { type: 'mouse', button: 0, label: 'Left Click' },
    MouseMiddle: { type: 'mouse', button: 1, label: 'Middle Click' },
    MouseRight: { type: 'mouse', button: 2, label: 'Right Click' }
  };

  function getBinding(codeOrId) {
    if (!codeOrId) return null;
    const entry = KEY_CATALOG[codeOrId];
    return entry ? { ...entry } : null;
  }

  function formatKeyLabel(code, key) {
    if (KEY_CATALOG[code]) return KEY_CATALOG[code].label;
    if (!key) return code || 'Key';
    if (key === ' ') return 'Space';
    if (key.length === 1) return key.toUpperCase();
    return key;
  }

  function bindingFromKeyboardEvent(event) {
    if (!event) return null;
    const code = event.code || '';
    if (code && KEY_CATALOG[code]) {
      return { ...KEY_CATALOG[code] };
    }
    const key = event.key || '';
    const keyCode = typeof event.keyCode === 'number' && event.keyCode > 0
      ? event.keyCode
      : (typeof event.which === 'number' ? event.which : 0);

    if (!code && !key) return null;
    return {
      type: 'key',
      code: code || key,
      key: key || code,
      keyCode,
      label: formatKeyLabel(code, key)
    };
  }

  function bindingActionId(binding) {
    if (!binding) return '';
    if (binding.type === 'mouse') {
      return `mouse:${binding.button}`;
    }
    return `key:${binding.code || binding.key}`;
  }

  return {
    STANDARD_BUTTON_SLOTS,
    KEY_CATALOG,
    getBinding,
    bindingFromKeyboardEvent,
    bindingActionId
  };
});
