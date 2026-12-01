(function (root, factory) {
  const keyCodes =
    root.PadPlayKeyCodes ||
    (typeof require === 'function' ? require('./key-codes.js') : null);
  const api = factory(keyCodes);
  root.PadPlayPresets = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self, function (KeyCodes) {
  'use strict';

  const STORAGE_KEY = 'padplay_config_v1';

  const key = (id) => KeyCodes.getBinding(id);

  const PRESET_DEFINITIONS = {
    'wasd-mouse': {
      id: 'wasd-mouse',
      name: 'WASD + Mouse (Action / 3D)',
      description: 'Left stick moves (WASD), right stick aims mouse, RT shoots, A jumps.',
      deadzone: 0.22,
      triggerThreshold: 0.35,
      mouseSensitivity: 14,
      showVirtualCursor: true,
      leftStick: {
        mode: 'keys',
        up: key('KeyW'),
        down: key('KeyS'),
        left: key('KeyA'),
        right: key('KeyD')
      },
      rightStick: {
        mode: 'mouse',
        up: key('ArrowUp'),
        down: key('ArrowDown'),
        left: key('ArrowLeft'),
        right: key('ArrowRight')
      },
      buttons: {
        0: key('Space'),       // A -> Jump
        1: key('KeyC'),        // B -> Crouch
        2: key('KeyR'),        // X -> Reload
        3: key('KeyE'),        // Y -> Interact
        4: key('KeyQ'),        // LB -> Ability / Prev
        5: key('KeyF'),        // RB -> Melee / Ability
        6: key('MouseRight'),  // LT -> Aim / Secondary
        7: key('MouseLeft'),   // RT -> Fire / Primary
        8: key('Tab'),         // Back / Select
        9: key('Escape'),      // Start / Menu
        10: key('ShiftLeft'),  // L3 -> Sprint
        11: key('KeyV'),       // R3 -> Alt Action
        12: key('Digit1'),     // D-Up
        13: key('Digit3'),     // D-Down
        14: key('Digit4'),     // D-Left
        15: key('Digit2'),     // D-Right
        16: null
      },
      customAxes: []
    },

    'platformer-arrows': {
      id: 'platformer-arrows',
      name: 'Platformer / Retro (Arrows)',
      description: 'Left stick & D-pad use Arrow keys, A jumps (Space), X/Y map to Z/X.',
      deadzone: 0.24,
      triggerThreshold: 0.35,
      mouseSensitivity: 12,
      showVirtualCursor: false,
      leftStick: {
        mode: 'keys',
        up: key('ArrowUp'),
        down: key('ArrowDown'),
        left: key('ArrowLeft'),
        right: key('ArrowRight')
      },
      rightStick: {
        mode: 'none',
        up: key('KeyW'),
        down: key('KeyS'),
        left: key('KeyA'),
        right: key('KeyD')
      },
      buttons: {
        0: key('Space'),       // A -> Jump
        1: key('ShiftLeft'),   // B -> Dash / Run
        2: key('KeyZ'),        // X -> Action 1
        3: key('KeyX'),        // Y -> Action 2
        4: key('KeyQ'),        // LB
        5: key('KeyE'),        // RB
        6: key('ControlLeft'), // LT
        7: key('Enter'),       // RT
        8: key('Escape'),      // Select
        9: key('Enter'),       // Start
        10: null,
        11: null,
        12: key('ArrowUp'),
        13: key('ArrowDown'),
        14: key('ArrowLeft'),
        15: key('ArrowRight'),
        16: null
      },
      customAxes: []
    },

    racing: {
      id: 'racing',
      name: 'Racing / Driving',
      description: 'Left stick steers (Left/Right), RT accelerates (Up), LT brakes (Down), A handbrakes.',
      deadzone: 0.18,
      triggerThreshold: 0.25,
      mouseSensitivity: 12,
      showVirtualCursor: false,
      leftStick: {
        mode: 'keys',
        up: null,
        down: null,
        left: key('ArrowLeft'),
        right: key('ArrowRight')
      },
      rightStick: {
        mode: 'none',
        up: null,
        down: null,
        left: null,
        right: null
      },
      buttons: {
        0: key('Space'),       // A -> Handbrake
        1: key('KeyC'),        // B -> Camera
        2: key('ShiftLeft'),   // X -> Nitro / Boost
        3: key('KeyR'),        // Y -> Reset car
        4: key('KeyQ'),
        5: key('KeyE'),
        6: key('ArrowDown'),   // LT -> Brake / Reverse
        7: key('ArrowUp'),     // RT -> Accelerate
        8: key('Tab'),
        9: key('Escape'),
        10: null,
        11: null,
        12: key('ArrowUp'),
        13: key('ArrowDown'),
        14: key('ArrowLeft'),
        15: key('ArrowRight'),
        16: null
      },
      customAxes: []
    }
  };

  function cloneProfile(profile) {
    return JSON.parse(JSON.stringify(profile));
  }

  function createProfileFromPreset(presetId) {
    const template = PRESET_DEFINITIONS[presetId] || PRESET_DEFINITIONS['wasd-mouse'];
    return cloneProfile(template);
  }

  function getDefaultConfig() {
    return {
      globalEnabled: true,
      showHudToast: true,
      defaultProfileId: 'wasd-mouse',
      profiles: {
        'wasd-mouse': createProfileFromPreset('wasd-mouse'),
        'platformer-arrows': createProfileFromPreset('platformer-arrows'),
        racing: createProfileFromPreset('racing')
      },
      // Map of hostname -> { enabled: boolean, profileId: string }
      siteSettings: {}
    };
  }

  function normalizeHostname(urlOrHost) {
    if (!urlOrHost) return '';
    try {
      if (urlOrHost.includes('://')) {
        return new URL(urlOrHost).hostname.toLowerCase();
      }
      return String(urlOrHost).trim().toLowerCase();
    } catch {
      return '';
    }
  }

  function resolveSiteState(config, hostname) {
    const safeConfig = config || getDefaultConfig();
    const host = normalizeHostname(hostname);
    const siteEntry = host && safeConfig.siteSettings ? safeConfig.siteSettings[host] : null;
    const enabled = siteEntry && typeof siteEntry.enabled === 'boolean'
      ? siteEntry.enabled
      : Boolean(safeConfig.globalEnabled);

    const profileId = (siteEntry && siteEntry.profileId) || safeConfig.defaultProfileId || 'wasd-mouse';
    const profile =
      (safeConfig.profiles && safeConfig.profiles[profileId]) ||
      (safeConfig.profiles && safeConfig.profiles[safeConfig.defaultProfileId]) ||
      createProfileFromPreset('wasd-mouse');

    return {
      hostname: host,
      enabled,
      profileId: profile.id || profileId,
      profile,
      showHudToast: safeConfig.showHudToast !== false
    };
  }

  return {
    STORAGE_KEY,
    PRESET_DEFINITIONS,
    cloneProfile,
    createProfileFromPreset,
    getDefaultConfig,
    normalizeHostname,
    resolveSiteState
  };
});
