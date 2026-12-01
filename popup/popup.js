(function () {
  'use strict';

  const { STANDARD_BUTTON_SLOTS } = globalThis.PadPlayKeyCodes;
  const {
    STORAGE_KEY,
    getDefaultConfig,
    normalizeHostname,
    resolveSiteState
  } = globalThis.PadPlayPresets;

  const siteHostLabel = document.getElementById('siteHostLabel');
  const siteEnabledToggle = document.getElementById('siteEnabledToggle');
  const padStatusDot = document.getElementById('padStatusDot');
  const padName = document.getElementById('padName');
  const padMeta = document.getElementById('padMeta');
  const livePills = document.getElementById('livePills');
  const profileSelect = document.getElementById('profileSelect');
  const profileDesc = document.getElementById('profileDesc');
  const quickPreview = document.getElementById('quickPreview');
  const deadzoneRange = document.getElementById('deadzoneRange');
  const deadzoneVal = document.getElementById('deadzoneVal');
  const mouseSpeedRange = document.getElementById('mouseSpeedRange');
  const mouseSpeedVal = document.getElementById('mouseSpeedVal');
  const virtualCursorToggle = document.getElementById('virtualCursorToggle');
  const openOptionsBtn = document.getElementById('openOptionsBtn');

  let config = getDefaultConfig();
  let activeHost = '';
  let isWebTab = false;
  let rafId = null;

  async function loadConfig() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    config = stored[STORAGE_KEY] || getDefaultConfig();
  }

  async function saveConfig() {
    await chrome.storage.local.set({ [STORAGE_KEY]: config });
  }

  function formatStickSummary(stick) {
    if (!stick || stick.mode === 'none') return 'Disabled';
    if (stick.mode === 'mouse') return 'Mouse Cursor';
    if (stick.mode === 'pointer_lock') return 'Camera Look';
    const labels = [stick.up?.label, stick.left?.label, stick.down?.label, stick.right?.label]
      .filter(Boolean);
    return labels.length ? labels.join('/') : 'Keys';
  }

  function renderUI() {
    const state = resolveSiteState(config, activeHost);

    if (isWebTab && activeHost) {
      siteHostLabel.textContent = activeHost;
    } else {
      siteHostLabel.textContent = 'Global Default (non-game tab)';
    }

    siteEnabledToggle.checked = isWebTab ? state.enabled : Boolean(config.globalEnabled);

    profileSelect.innerHTML = '';
    for (const [id, prof] of Object.entries(config.profiles || {})) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = prof.name || id;
      if (id === state.profileId) opt.selected = true;
      profileSelect.appendChild(opt);
    }

    const activeProfile = state.profile;
    profileDesc.textContent = activeProfile.description || 'Custom controller mapping profile.';

    deadzoneRange.value = String(activeProfile.deadzone ?? 0.22);
    deadzoneVal.textContent = Number(deadzoneRange.value).toFixed(2);

    mouseSpeedRange.value = String(activeProfile.mouseSensitivity ?? 14);
    mouseSpeedVal.textContent = String(mouseSpeedRange.value);

    virtualCursorToggle.checked = activeProfile.showVirtualCursor !== false;

    const previewItems = [
      ['L-Stick', formatStickSummary(activeProfile.leftStick)],
      ['R-Stick', formatStickSummary(activeProfile.rightStick)],
      ['A / Cross', activeProfile.buttons?.[0]?.label || '—'],
      ['B / Circle', activeProfile.buttons?.[1]?.label || '—'],
      ['X / Square', activeProfile.buttons?.[2]?.label || '—'],
      ['Y / Triangle', activeProfile.buttons?.[3]?.label || '—'],
      ['LT / L2', activeProfile.buttons?.[6]?.label || '—'],
      ['RT / R2', activeProfile.buttons?.[7]?.label || '—']
    ];

    quickPreview.innerHTML = '';
    for (const [padKey, mappedKey] of previewItems) {
      const item = document.createElement('div');
      item.className = 'quick-item';
      const leftSpan = document.createElement('span');
      leftSpan.className = 'pad-key';
      leftSpan.textContent = padKey;
      const rightSpan = document.createElement('span');
      rightSpan.className = 'mapped-key';
      rightSpan.textContent = mappedKey;
      item.append(leftSpan, rightSpan);
      quickPreview.appendChild(item);
    }
  }

  function pollGamepadPreview() {
    rafId = requestAnimationFrame(pollGamepadPreview);
    if (typeof navigator.getGamepads !== 'function') return;

    const pads = navigator.getGamepads();
    let pad = null;
    for (const p of pads) {
      if (p && p.connected) {
        pad = p;
        break;
      }
    }

    if (!pad) {
      padStatusDot.classList.remove('connected');
      padName.textContent = 'Press any controller button...';
      padMeta.textContent = 'No active controller detected yet';
      livePills.innerHTML = '';
      return;
    }

    padStatusDot.classList.add('connected');
    padName.textContent = pad.id.split('(')[0].trim() || 'Connected Controller';
    const mappingTag = pad.mapping === 'standard' ? 'Standard layout' : 'Non-standard layout (use Remapper)';
    padMeta.textContent = `${mappingTag} • ${pad.buttons.length} buttons, ${pad.axes.length} axes`;

    const pressed = [];
    pad.buttons.forEach((btn, idx) => {
      if (btn && (btn.pressed || btn.value > 0.35)) {
        const slot = STANDARD_BUTTON_SLOTS.find((s) => s.index === idx);
        pressed.push(slot ? slot.short : `B${idx}`);
      }
    });

    if (Math.hypot(pad.axes[0] || 0, pad.axes[1] || 0) > 0.3) pressed.push('L-Stick');
    if (Math.hypot(pad.axes[2] || 0, pad.axes[3] || 0) > 0.3) pressed.push('R-Stick');

    livePills.innerHTML = '';
    if (pressed.length === 0) {
      const idle = document.createElement('span');
      idle.className = 'pad-meta';
      idle.textContent = 'Idle — press buttons to test';
      livePills.appendChild(idle);
    } else {
      for (const label of pressed.slice(0, 8)) {
        const pill = document.createElement('span');
        pill.className = 'pill';
        pill.textContent = label;
        livePills.appendChild(pill);
      }
    }
  }

  function ensureSiteEntry() {
    if (!config.siteSettings) config.siteSettings = {};
    if (!config.siteSettings[activeHost]) {
      config.siteSettings[activeHost] = {
        enabled: Boolean(config.globalEnabled),
        profileId: config.defaultProfileId || 'wasd-mouse'
      };
    }
    return config.siteSettings[activeHost];
  }

  function getActiveProfileObj() {
    const state = resolveSiteState(config, activeHost);
    return config.profiles[state.profileId];
  }

  siteEnabledToggle.addEventListener('change', async () => {
    if (isWebTab && activeHost) {
      const entry = ensureSiteEntry();
      entry.enabled = siteEnabledToggle.checked;
    } else {
      config.globalEnabled = siteEnabledToggle.checked;
    }
    await saveConfig();
    renderUI();
  });

  profileSelect.addEventListener('change', async () => {
    const newId = profileSelect.value;
    if (isWebTab && activeHost) {
      const entry = ensureSiteEntry();
      entry.profileId = newId;
    } else {
      config.defaultProfileId = newId;
    }
    await saveConfig();
    renderUI();
  });

  deadzoneRange.addEventListener('input', () => {
    deadzoneVal.textContent = Number(deadzoneRange.value).toFixed(2);
  });

  deadzoneRange.addEventListener('change', async () => {
    const prof = getActiveProfileObj();
    if (!prof) return;
    prof.deadzone = Number(deadzoneRange.value);
    await saveConfig();
  });

  mouseSpeedRange.addEventListener('input', () => {
    mouseSpeedVal.textContent = String(mouseSpeedRange.value);
  });

  mouseSpeedRange.addEventListener('change', async () => {
    const prof = getActiveProfileObj();
    if (!prof) return;
    prof.mouseSensitivity = Number(mouseSpeedRange.value);
    await saveConfig();
  });

  virtualCursorToggle.addEventListener('change', async () => {
    const prof = getActiveProfileObj();
    if (!prof) return;
    prof.showVirtualCursor = virtualCursorToggle.checked;
    await saveConfig();
  });

  openOptionsBtn.addEventListener('click', async () => {
    await chrome.runtime.openOptionsPage();
    window.close();
  });

  async function init() {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const url = tab?.url || '';
      if (url.startsWith('http://') || url.startsWith('https://')) {
        isWebTab = true;
        activeHost = normalizeHostname(url);
      }
      await loadConfig();
      renderUI();
      pollGamepadPreview();
    } catch (err) {
      console.error('PadPlay popup init error:', err);
    }
  }

  window.addEventListener('unload', () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
  });

  init();
})();
