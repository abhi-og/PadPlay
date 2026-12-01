(function () {
  'use strict';

  const {
    STANDARD_BUTTON_SLOTS,
    getBinding,
    bindingFromKeyboardEvent
  } = globalThis.PadPlayKeyCodes;
  const {
    STORAGE_KEY,
    PRESET_DEFINITIONS,
    cloneProfile,
    createProfileFromPreset,
    getDefaultConfig
  } = globalThis.PadPlayPresets;

  const hudToastToggle = document.getElementById('hudToastToggle');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFileInput = document.getElementById('importFileInput');

  const testerBadge = document.getElementById('testerBadge');
  const testerPadInfo = document.getElementById('testerPadInfo');
  const testerButtons = document.getElementById('testerButtons');
  const testerAxes = document.getElementById('testerAxes');
  const detectCustomInputBtn = document.getElementById('detectCustomInputBtn');

  const defaultProfileSelect = document.getElementById('defaultProfileSelect');
  const siteRulesList = document.getElementById('siteRulesList');

  const profileEditorSelect = document.getElementById('profileEditorSelect');
  const profileNameInput = document.getElementById('profileNameInput');
  const newProfileBtn = document.getElementById('newProfileBtn');
  const duplicateProfileBtn = document.getElementById('duplicateProfileBtn');
  const resetProfileBtn = document.getElementById('resetProfileBtn');
  const deleteProfileBtn = document.getElementById('deleteProfileBtn');

  const leftStickMode = document.getElementById('leftStickMode');
  const rightStickMode = document.getElementById('rightStickMode');
  const leftStickKeys = document.getElementById('leftStickKeys');
  const rightStickKeys = document.getElementById('rightStickKeys');

  const deadzoneInput = document.getElementById('deadzoneInput');
  const deadzoneLabel = document.getElementById('deadzoneLabel');
  const triggerInput = document.getElementById('triggerInput');
  const triggerLabel = document.getElementById('triggerLabel');
  const mouseSpeedInput = document.getElementById('mouseSpeedInput');
  const mouseSpeedLabel = document.getElementById('mouseSpeedLabel');
  const virtualCursorInput = document.getElementById('virtualCursorInput');

  const buttonMappingsGrid = document.getElementById('buttonMappingsGrid');
  const customAxesList = document.getElementById('customAxesList');

  const bindDialog = document.getElementById('bindDialog');
  const bindDialogTitle = document.getElementById('bindDialogTitle');
  const quickBindButtons = document.getElementById('quickBindButtons');
  const unbindBtn = document.getElementById('unbindBtn');
  const cancelBindBtn = document.getElementById('cancelBindBtn');

  const detectDialog = document.getElementById('detectDialog');
  const detectStatus = document.getElementById('detectStatus');
  const cancelDetectBtn = document.getElementById('cancelDetectBtn');

  let config = getDefaultConfig();
  let selectedProfileId = config.defaultProfileId;
  let activeBindTarget = null;
  let isDetectingRaw = false;
  let detectBaselineAxes = [];
  let rafId = null;

  const QUICK_BIND_KEYS = [
    'MouseLeft',
    'MouseRight',
    'MouseMiddle',
    'Space',
    'Enter',
    'ShiftLeft',
    'Escape',
    'Tab',
    'ControlLeft'
  ];

  async function loadConfig() {
    const stored = await chrome.storage.local.get(STORAGE_KEY);
    config = stored[STORAGE_KEY] || getDefaultConfig();
    if (!config.profiles || !Object.keys(config.profiles).length) {
      config = getDefaultConfig();
    }
    if (!config.profiles[selectedProfileId]) {
      selectedProfileId = config.defaultProfileId || Object.keys(config.profiles)[0];
    }
  }

  async function saveConfig() {
    await chrome.storage.local.set({ [STORAGE_KEY]: config });
  }

  function getEditingProfile() {
    return config.profiles[selectedProfileId];
  }

  function makeBindButton(binding, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = binding ? 'bind-btn' : 'bind-btn unbound';
    btn.textContent = binding ? binding.label : 'Unbound';
    btn.addEventListener('click', onClick);
    return btn;
  }

  function renderStickDirectionGrid(container, stickKey, stickObj) {
    container.innerHTML = '';
    if (!stickObj || stickObj.mode !== 'keys') {
      const msg = document.createElement('p');
      msg.className = 'muted';
      msg.textContent =
        stickObj?.mode === 'mouse'
          ? 'Moves virtual cursor across screen.'
          : stickObj?.mode === 'pointer_lock'
            ? 'Sends relative mouse look movement.'
            : 'Stick disabled in this profile.';
      container.appendChild(msg);
      return;
    }

    const dirs = [
      ['up', 'Up'],
      ['down', 'Down'],
      ['left', 'Left'],
      ['right', 'Right']
    ];
    for (const [dir, label] of dirs) {
      const row = document.createElement('div');
      row.className = 'binding-slot';
      const name = document.createElement('span');
      name.className = 'slot-name';
      name.textContent = label;
      const btn = makeBindButton(stickObj[dir], () => {
        openBindDialog(`${stickKey === 'leftStick' ? 'Left' : 'Right'} Stick ${label}`, (newBinding) => {
          stickObj[dir] = newBinding;
        });
      });
      row.append(name, btn);
      container.appendChild(row);
    }
  }

  function renderProfileControls() {
    hudToastToggle.checked = config.showHudToast !== false;

    defaultProfileSelect.innerHTML = '';
    profileEditorSelect.innerHTML = '';

    for (const [id, prof] of Object.entries(config.profiles)) {
      const opt1 = document.createElement('option');
      opt1.value = id;
      opt1.textContent = prof.name || id;
      if (id === config.defaultProfileId) opt1.selected = true;
      defaultProfileSelect.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = id;
      opt2.textContent = prof.name || id;
      if (id === selectedProfileId) opt2.selected = true;
      profileEditorSelect.appendChild(opt2);
    }

    const profile = getEditingProfile();
    if (!profile) return;

    profileNameInput.value = profile.name || selectedProfileId;
    const isBuiltIn = Boolean(PRESET_DEFINITIONS[selectedProfileId]);
    deleteProfileBtn.disabled = isBuiltIn || Object.keys(config.profiles).length <= 1;
    resetProfileBtn.disabled = !isBuiltIn;

    leftStickMode.value = profile.leftStick?.mode || 'keys';
    rightStickMode.value = profile.rightStick?.mode || 'mouse';
    renderStickDirectionGrid(leftStickKeys, 'leftStick', profile.leftStick);
    renderStickDirectionGrid(rightStickKeys, 'rightStick', profile.rightStick);

    deadzoneInput.value = String(profile.deadzone ?? 0.22);
    deadzoneLabel.textContent = Number(deadzoneInput.value).toFixed(2);

    triggerInput.value = String(profile.triggerThreshold ?? 0.35);
    triggerLabel.textContent = Number(triggerInput.value).toFixed(2);

    mouseSpeedInput.value = String(profile.mouseSensitivity ?? 14);
    mouseSpeedLabel.textContent = String(mouseSpeedInput.value);

    virtualCursorInput.checked = profile.showVirtualCursor !== false;

    // Standard + extra numeric button slots
    buttonMappingsGrid.innerHTML = '';
    const allIndices = new Set(STANDARD_BUTTON_SLOTS.map((s) => s.index));
    for (const k of Object.keys(profile.buttons || {})) {
      allIndices.add(Number(k));
    }

    const sortedIndices = Array.from(allIndices).sort((a, b) => a - b);
    for (const idx of sortedIndices) {
      const std = STANDARD_BUTTON_SLOTS.find((s) => s.index === idx);
      const row = document.createElement('div');
      row.className = 'binding-slot';
      row.dataset.btnIndex = String(idx);

      const left = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'slot-name';
      title.textContent = std ? std.name : `Custom Button ${idx}`;
      const sub = document.createElement('div');
      sub.className = 'slot-index';
      sub.textContent = `Button #${idx}`;
      left.append(title, sub);

      const binding = profile.buttons?.[idx] || null;
      const btn = makeBindButton(binding, () => {
        openBindDialog(title.textContent, (newBinding) => {
          if (!profile.buttons) profile.buttons = {};
          profile.buttons[idx] = newBinding;
        });
      });

      row.append(left, btn);
      buttonMappingsGrid.appendChild(row);
    }

    renderCustomAxes(profile);
    renderSiteRules();
  }

  function renderCustomAxes(profile) {
    customAxesList.innerHTML = '';
    const rules = profile.customAxes || [];
    if (!rules.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No custom axis rules yet. Use "+ Detect Any Button / Axis" on the left for non-standard controllers.';
      customAxesList.appendChild(empty);
      return;
    }

    rules.forEach((rule, index) => {
      const row = document.createElement('div');
      row.className = 'custom-axis-row';

      const info = document.createElement('span');
      const dirLabel = rule.direction < 0 ? 'Negative (-)' : 'Positive (+)';
      info.textContent = `Axis #${rule.axis} (${dirLabel})`;

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.gap = '6px';

      const bindBtn = makeBindButton(rule.binding, () => {
        openBindDialog(`Axis #${rule.axis} (${dirLabel})`, (newBinding) => {
          rule.binding = newBinding;
        });
      });

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-danger';
      removeBtn.textContent = 'Remove';
      removeBtn.addEventListener('click', async () => {
        profile.customAxes.splice(index, 1);
        await saveConfig();
        renderProfileControls();
      });

      right.append(bindBtn, removeBtn);
      row.append(info, right);
      customAxesList.appendChild(row);
    });
  }

  function renderSiteRules() {
    siteRulesList.innerHTML = '';
    const entries = Object.entries(config.siteSettings || {});
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'No per-site overrides saved yet.';
      siteRulesList.appendChild(empty);
      return;
    }

    for (const [host, entry] of entries) {
      const row = document.createElement('div');
      row.className = 'site-rule-row';

      const info = document.createElement('div');
      const hostEl = document.createElement('div');
      hostEl.style.fontWeight = '600';
      hostEl.textContent = host;
      const meta = document.createElement('div');
      meta.className = 'muted';
      const profName = config.profiles[entry.profileId]?.name || entry.profileId;
      meta.textContent = `${entry.enabled ? 'Enabled' : 'Disabled'} • ${profName}`;
      info.append(hostEl, meta);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        delete config.siteSettings[host];
        await saveConfig();
        renderSiteRules();
      });

      row.append(info, delBtn);
      siteRulesList.appendChild(row);
    }
  }

  function openBindDialog(label, applyFn) {
    activeBindTarget = { label, applyFn };
    bindDialogTitle.textContent = `Bind: ${label}`;
    bindDialog.showModal();
  }

  function initQuickBindButtons() {
    quickBindButtons.innerHTML = '';
    for (const codeId of QUICK_BIND_KEYS) {
      const binding = getBinding(codeId);
      if (!binding) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary';
      btn.textContent = binding.label;
      btn.addEventListener('click', async () => {
        if (!activeBindTarget) return;
        activeBindTarget.applyFn(binding);
        activeBindTarget = null;
        bindDialog.close();
        await saveConfig();
        renderProfileControls();
      });
      quickBindButtons.appendChild(btn);
    }
  }

  window.addEventListener('keydown', async (e) => {
    if (!bindDialog.open || !activeBindTarget) return;
    e.preventDefault();
    e.stopPropagation();

    const binding = bindingFromKeyboardEvent(e);
    if (!binding) return;

    activeBindTarget.applyFn(binding);
    activeBindTarget = null;
    bindDialog.close();
    await saveConfig();
    renderProfileControls();
  });

  unbindBtn.addEventListener('click', async () => {
    if (!activeBindTarget) return;
    activeBindTarget.applyFn(null);
    activeBindTarget = null;
    bindDialog.close();
    await saveConfig();
    renderProfileControls();
  });

  cancelBindBtn.addEventListener('click', () => {
    activeBindTarget = null;
    bindDialog.close();
  });

  function pollTesterLoop() {
    rafId = requestAnimationFrame(pollTesterLoop);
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
      testerBadge.textContent = 'Disconnected';
      testerBadge.classList.remove('connected');
      testerPadInfo.textContent = 'Connect your controller and press any button to test.';
      testerButtons.innerHTML = '';
      testerAxes.innerHTML = '';
      return;
    }

    testerBadge.textContent = 'Connected';
    testerBadge.classList.add('connected');
    testerPadInfo.textContent = `${pad.id} • mapping: "${pad.mapping || 'non-standard'}"`;

    // Raw buttons
    testerButtons.innerHTML = '';
    pad.buttons.forEach((btn, idx) => {
      const pressed = Boolean(btn && (btn.pressed || btn.value > 0.35));
      const box = document.createElement('div');
      box.className = pressed ? 'raw-btn active' : 'raw-btn';
      box.textContent = `B${idx}:${(btn?.value || 0).toFixed(1)}`;
      testerButtons.appendChild(box);

      const slot = buttonMappingsGrid.querySelector(`[data-btn-index="${idx}"]`);
      if (slot) slot.classList.toggle('live-pressed', pressed);
    });

    // Raw axes
    testerAxes.innerHTML = '';
    pad.axes.forEach((val, idx) => {
      const row = document.createElement('div');
      row.className = 'axis-row';

      const lbl = document.createElement('span');
      lbl.textContent = `Axis ${idx}`;

      const barWrap = document.createElement('div');
      barWrap.className = 'axis-bar-wrap';
      const fill = document.createElement('div');
      fill.className = 'axis-bar-fill';
      const pct = Math.min(50, Math.abs(val) * 50);
      if (val >= 0) {
        fill.style.left = '50%';
        fill.style.width = `${pct}%`;
      } else {
        fill.style.left = `${50 - pct}%`;
        fill.style.width = `${pct}%`;
      }
      barWrap.appendChild(fill);

      const num = document.createElement('span');
      num.textContent = val.toFixed(2);

      row.append(lbl, barWrap, num);
      testerAxes.appendChild(row);
    });

    // Raw input detection mode
    if (isDetectingRaw) {
      for (let i = 0; i < pad.buttons.length; i++) {
        if (pad.buttons[i]?.pressed || pad.buttons[i]?.value > 0.6) {
          isDetectingRaw = false;
          detectDialog.close();
          const profile = getEditingProfile();
          if (!profile.buttons) profile.buttons = {};
          if (!(i in profile.buttons)) profile.buttons[i] = null;
          renderProfileControls();
          openBindDialog(`Detected Button #${i}`, (newBinding) => {
            profile.buttons[i] = newBinding;
          });
          return;
        }
      }

      for (let a = 0; a < pad.axes.length; a++) {
        const base = detectBaselineAxes[a] ?? 0;
        const delta = pad.axes[a] - base;
        if (Math.abs(delta) > 0.55 && Math.abs(pad.axes[a]) > 0.65) {
          const direction = pad.axes[a] < 0 ? -1 : 1;
          isDetectingRaw = false;
          detectDialog.close();
          const profile = getEditingProfile();
          if (!profile.customAxes) profile.customAxes = [];
          const existing = profile.customAxes.find(
            (r) => r.axis === a && r.direction === direction
          );
          const rule = existing || {
            axis: a,
            direction,
            threshold: 0.5,
            binding: null
          };
          if (!existing) profile.customAxes.push(rule);
          renderProfileControls();
          openBindDialog(
            `Detected Axis #${a} (${direction < 0 ? 'Negative' : 'Positive'})`,
            (newBinding) => {
              rule.binding = newBinding;
            }
          );
          return;
        }
      }
    }
  }

  detectCustomInputBtn.addEventListener('click', () => {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads).find((p) => p && p.connected);
    if (!pad) {
      detectStatus.textContent = 'No controller connected yet! Press a button on your controller first.';
      detectDialog.showModal();
      isDetectingRaw = true;
      detectBaselineAxes = [];
      return;
    }
    detectBaselineAxes = Array.from(pad.axes);
    detectStatus.textContent = 'Waiting... Press ANY button or push ANY stick/trigger now.';
    isDetectingRaw = true;
    detectDialog.showModal();
  });

  cancelDetectBtn.addEventListener('click', () => {
    isDetectingRaw = false;
    detectDialog.close();
  });

  hudToastToggle.addEventListener('change', async () => {
    config.showHudToast = hudToastToggle.checked;
    await saveConfig();
  });

  defaultProfileSelect.addEventListener('change', async () => {
    config.defaultProfileId = defaultProfileSelect.value;
    await saveConfig();
  });

  profileEditorSelect.addEventListener('change', () => {
    selectedProfileId = profileEditorSelect.value;
    renderProfileControls();
  });

  profileNameInput.addEventListener('change', async () => {
    const profile = getEditingProfile();
    if (!profile) return;
    const trimmed = profileNameInput.value.trim();
    if (trimmed) profile.name = trimmed;
    await saveConfig();
    renderProfileControls();
  });

  newProfileBtn.addEventListener('click', async () => {
    const id = `custom-${Date.now()}`;
    const prof = createProfileFromPreset('wasd-mouse');
    prof.id = id;
    prof.name = `Custom ${Object.keys(config.profiles).length + 1}`;
    prof.description = 'User-created custom profile.';
    config.profiles[id] = prof;
    selectedProfileId = id;
    await saveConfig();
    renderProfileControls();
  });

  duplicateProfileBtn.addEventListener('click', async () => {
    const source = getEditingProfile();
    if (!source) return;
    const id = `custom-${Date.now()}`;
    const copy = cloneProfile(source);
    copy.id = id;
    copy.name = `${source.name} (Copy)`;
    config.profiles[id] = copy;
    selectedProfileId = id;
    await saveConfig();
    renderProfileControls();
  });

  resetProfileBtn.addEventListener('click', async () => {
    if (!PRESET_DEFINITIONS[selectedProfileId]) return;
    config.profiles[selectedProfileId] = createProfileFromPreset(selectedProfileId);
    await saveConfig();
    renderProfileControls();
  });

  deleteProfileBtn.addEventListener('click', async () => {
    if (PRESET_DEFINITIONS[selectedProfileId]) return;
    delete config.profiles[selectedProfileId];
    const fallbackId = Object.keys(config.profiles)[0];
    if (config.defaultProfileId === selectedProfileId) {
      config.defaultProfileId = fallbackId;
    }
    for (const entry of Object.values(config.siteSettings || {})) {
      if (entry.profileId === selectedProfileId) {
        entry.profileId = fallbackId;
      }
    }
    selectedProfileId = fallbackId;
    await saveConfig();
    renderProfileControls();
  });

  leftStickMode.addEventListener('change', async () => {
    const prof = getEditingProfile();
    if (!prof) return;
    prof.leftStick.mode = leftStickMode.value;
    await saveConfig();
    renderProfileControls();
  });

  rightStickMode.addEventListener('change', async () => {
    const prof = getEditingProfile();
    if (!prof) return;
    prof.rightStick.mode = rightStickMode.value;
    await saveConfig();
    renderProfileControls();
  });

  deadzoneInput.addEventListener('input', () => {
    deadzoneLabel.textContent = Number(deadzoneInput.value).toFixed(2);
  });
  deadzoneInput.addEventListener('change', async () => {
    getEditingProfile().deadzone = Number(deadzoneInput.value);
    await saveConfig();
  });

  triggerInput.addEventListener('input', () => {
    triggerLabel.textContent = Number(triggerInput.value).toFixed(2);
  });
  triggerInput.addEventListener('change', async () => {
    getEditingProfile().triggerThreshold = Number(triggerInput.value);
    await saveConfig();
  });

  mouseSpeedInput.addEventListener('input', () => {
    mouseSpeedLabel.textContent = String(mouseSpeedInput.value);
  });
  mouseSpeedInput.addEventListener('change', async () => {
    getEditingProfile().mouseSensitivity = Number(mouseSpeedInput.value);
    await saveConfig();
  });

  virtualCursorInput.addEventListener('change', async () => {
    getEditingProfile().showVirtualCursor = virtualCursorInput.checked;
    await saveConfig();
  });

  exportBtn.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'padplay-profiles.json';
    a.click();
    URL.revokeObjectURL(url);
  });

  importBtn.addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !parsed.profiles) {
        throw new Error('Invalid PadPlay JSON format');
      }
      config = parsed;
      selectedProfileId = config.defaultProfileId || Object.keys(config.profiles)[0];
      await saveConfig();
      renderProfileControls();
    } catch (err) {
      alert(`Failed to import config: ${err.message}`);
    } finally {
      importFileInput.value = '';
    }
  });

  async function init() {
    initQuickBindButtons();
    await loadConfig();
    renderProfileControls();
    pollTesterLoop();
  }

  window.addEventListener('unload', () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
  });

  init();
})();
