(function () {
  'use strict';

  const { STORAGE_KEY, getDefaultConfig, resolveSiteState } = globalThis.PadPlayPresets;
  const { createMapperSession } = globalThis.PadPlayMapperEngine;

  let currentConfig = getDefaultConfig();
  let topHostname = window.location.hostname.toLowerCase();
  let siteState = resolveSiteState(currentConfig, topHostname);

  const session = createMapperSession();
  let rafId = null;
  let lastFrameTime = performance.now();
  let lastMouseButtonsMask = 0;

  // Virtual cursor state (for Right Stick mouse mode)
  let cursorX = Math.round(window.innerWidth / 2);
  let cursorY = Math.round(window.innerHeight / 2);
  let lastCursorMoveAt = 0;
  let cursorEl = null;
  let shadowHost = null;
  let shadowRoot = null;
  let toastEl = null;
  let toastTimer = null;

  function ensureOverlayRoot() {
    if (shadowRoot) return shadowRoot;
    if (!document.documentElement) return null;

    shadowHost = document.createElement('div');
    shadowHost.id = 'padplay-overlay-host';
    shadowHost.style.cssText =
      'position:fixed;inset:0;pointer-events:none;z-index:2147483647;margin:0;padding:0;border:none;background:transparent;';
    shadowRoot = shadowHost.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      .padplay-cursor {
        position: fixed;
        top: 0;
        left: 0;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        border: 2px solid #ffffff;
        background: rgba(99, 102, 241, 0.85);
        box-shadow: 0 0 0 2px rgba(15, 23, 42, 0.75), 0 4px 12px rgba(0, 0, 0, 0.4);
        transform: translate(-50%, -50%);
        opacity: 0;
        transition: opacity 0.18s ease, transform 0.06s ease;
        pointer-events: none;
      }
      .padplay-cursor.visible {
        opacity: 1;
      }
      .padplay-cursor.clicking {
        transform: translate(-50%, -50%) scale(0.82);
        background: rgba(16, 185, 129, 0.95);
      }
      .padplay-toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        padding: 10px 14px;
        border-radius: 10px;
        background: rgba(17, 24, 39, 0.92);
        color: #f8fafc;
        border: 1px solid rgba(99, 102, 241, 0.55);
        font: 600 12px/1.4 system-ui, -apple-system, sans-serif;
        box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
        opacity: 0;
        transform: translateY(8px);
        transition: opacity 0.2s ease, transform 0.2s ease;
        pointer-events: none;
        max-width: 280px;
      }
      .padplay-toast.show {
        opacity: 1;
        transform: translateY(0);
      }
    `;
    shadowRoot.appendChild(style);

    cursorEl = document.createElement('div');
    cursorEl.className = 'padplay-cursor';
    shadowRoot.appendChild(cursorEl);

    toastEl = document.createElement('div');
    toastEl.className = 'padplay-toast';
    shadowRoot.appendChild(toastEl);

    document.documentElement.appendChild(shadowHost);
    return shadowRoot;
  }

  function showToast(text) {
    if (!siteState.showHudToast) return;
    if (window.top !== window && !isDeepestFocusedFrame()) return;
    if (!ensureOverlayRoot() || !toastEl) return;

    toastEl.textContent = text;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.classList.remove('show');
    }, 2600);
  }

  function updateVirtualCursorVisual(visible, clicking) {
    if (!siteState.profile?.showVirtualCursor || document.pointerLockElement) {
      if (cursorEl) cursorEl.classList.remove('visible');
      return;
    }
    if (!ensureOverlayRoot() || !cursorEl) return;
    cursorEl.style.left = `${cursorX}px`;
    cursorEl.style.top = `${cursorY}px`;
    cursorEl.classList.toggle('visible', Boolean(visible));
    cursorEl.classList.toggle('clicking', Boolean(clicking));
  }

  function isDeepestFocusedFrame() {
    if (document.visibilityState !== 'visible') return false;
    if (!document.hasFocus()) return false;
    const active = document.activeElement;
    if (active && active.tagName === 'IFRAME') return false;
    return true;
  }

  function getKeyTarget() {
    const active = document.activeElement;
    if (active && active !== document.body && active !== document.documentElement) {
      return active;
    }
    const canvas = document.querySelector('canvas');
    if (canvas) return canvas;
    return document.body || document.documentElement || document;
  }

  function dispatchKeyEvent(type, binding) {
    const target = getKeyTarget();
    const init = {
      key: binding.key,
      code: binding.code,
      keyCode: binding.keyCode || 0,
      which: binding.keyCode || 0,
      bubbles: true,
      cancelable: true,
      composed: true,
      repeat: false
    };
    const event = new KeyboardEvent(type, init);
    target.dispatchEvent(event);
  }

  function buttonBitFor(btnIndex) {
    if (btnIndex === 0) return 1;
    if (btnIndex === 1) return 4;
    if (btnIndex === 2) return 2;
    return 0;
  }

  function getMouseTarget() {
    if (document.pointerLockElement) {
      return document.pointerLockElement;
    }
    const el = document.elementFromPoint(cursorX, cursorY);
    return el || getKeyTarget();
  }

  function dispatchMouseMove(dx, dy, mode) {
    const locked = Boolean(document.pointerLockElement) || mode === 'pointer_lock';
    const target = getMouseTarget();
    const common = {
      bubbles: true,
      cancelable: true,
      composed: true,
      clientX: locked ? Math.round(window.innerWidth / 2) : cursorX,
      clientY: locked ? Math.round(window.innerHeight / 2) : cursorY,
      movementX: Math.round(dx),
      movementY: Math.round(dy),
      buttons: lastMouseButtonsMask
    };

    try {
      target.dispatchEvent(new PointerEvent('pointermove', { ...common, pointerId: 1, pointerType: 'mouse' }));
    } catch {
      // Fallback if PointerEvent constructor fails on unusual nodes
    }
    target.dispatchEvent(new MouseEvent('mousemove', common));
  }

  function dispatchMouseButton(isDown, buttonIndex) {
    const bit = buttonBitFor(buttonIndex);
    if (isDown) {
      lastMouseButtonsMask |= bit;
    } else {
      lastMouseButtonsMask &= ~bit;
    }

    const target = getMouseTarget();
    const locked = Boolean(document.pointerLockElement);
    const common = {
      bubbles: true,
      cancelable: true,
      composed: true,
      button: buttonIndex,
      buttons: lastMouseButtonsMask,
      clientX: locked ? Math.round(window.innerWidth / 2) : cursorX,
      clientY: locked ? Math.round(window.innerHeight / 2) : cursorY
    };

    const pointerType = isDown ? 'pointerdown' : 'pointerup';
    const mouseType = isDown ? 'mousedown' : 'mouseup';

    try {
      target.dispatchEvent(new PointerEvent(pointerType, { ...common, pointerId: 1, pointerType: 'mouse' }));
    } catch {
      // Ignore PointerEvent fallback
    }
    target.dispatchEvent(new MouseEvent(mouseType, common));

    if (!isDown && buttonIndex === 0) {
      target.dispatchEvent(new MouseEvent('click', common));
    }
  }

  function dispatchBinding(isDown, binding) {
    if (!binding) return;
    if (binding.type === 'mouse') {
      dispatchMouseButton(isDown, binding.button ?? 0);
    } else {
      dispatchKeyEvent(isDown ? 'keydown' : 'keyup', binding);
    }
  }

  function releaseAllHeldInputs() {
    const toRelease = session.releaseAll();
    for (const item of toRelease) {
      dispatchBinding(false, item.binding);
    }
    lastMouseButtonsMask = 0;
    updateVirtualCursorVisual(false, false);
  }

  function pickActiveGamepad() {
    if (typeof navigator.getGamepads !== 'function') return null;
    const pads = navigator.getGamepads();
    if (!pads) return null;
    for (const pad of pads) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }

  function pollLoop(now) {
    rafId = requestAnimationFrame(pollLoop);

    const dtSeconds = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;

    if (!siteState.enabled || !isDeepestFocusedFrame()) {
      if (session.getActiveActionIds().length > 0) {
        releaseAllHeldInputs();
      }
      return;
    }

    const gamepad = pickActiveGamepad();
    if (!gamepad) {
      if (session.getActiveActionIds().length > 0) {
        releaseAllHeldInputs();
      }
      return;
    }

    const result = session.update(gamepad, siteState.profile, dtSeconds);

    for (const item of result.actionsToRelease) {
      dispatchBinding(false, item.binding);
    }
    for (const item of result.actionsToPress) {
      dispatchBinding(true, item.binding);
    }

    if (result.mouseDelta) {
      const { dx, dy, mode } = result.mouseDelta;
      if (mode === 'mouse' && !document.pointerLockElement) {
        cursorX = Math.min(window.innerWidth - 1, Math.max(0, cursorX + dx));
        cursorY = Math.min(window.innerHeight - 1, Math.max(0, cursorY + dy));
        lastCursorMoveAt = now;
      }
      dispatchMouseMove(dx, dy, mode);
    }

    const cursorActive = now - lastCursorMoveAt < 2500;
    updateVirtualCursorVisual(cursorActive, lastMouseButtonsMask > 0);
  }

  function startPollingIfNeeded() {
    if (rafId !== null) return;
    lastFrameTime = performance.now();
    rafId = requestAnimationFrame(pollLoop);
  }

  function applyConfig(newConfig) {
    currentConfig = newConfig || getDefaultConfig();
    const prevEnabled = siteState.enabled;
    const prevProfileId = siteState.profileId;
    siteState = resolveSiteState(currentConfig, topHostname);

    if (!siteState.enabled || prevProfileId !== siteState.profileId) {
      releaseAllHeldInputs();
    }

    if (prevEnabled !== siteState.enabled || prevProfileId !== siteState.profileId) {
      if (siteState.enabled) {
        showToast(`PadPlay: ${siteState.profile.name}`);
      } else {
        showToast('PadPlay: Disabled on this site');
      }
    }
  }

  async function init() {
    try {
      const resp = await chrome.runtime.sendMessage({ type: 'GET_TAB_SITE_HOST' });
      if (resp && resp.hostname) {
        topHostname = resp.hostname;
      }
    } catch {
      // Fallback to local hostname if service worker isn't reachable yet
    }

    try {
      const stored = await chrome.storage.local.get(STORAGE_KEY);
      applyConfig(stored[STORAGE_KEY]);
    } catch (err) {
      console.error('PadPlay failed to load config:', err);
    }

    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[STORAGE_KEY]) {
        applyConfig(changes[STORAGE_KEY].newValue);
      }
    });

    window.addEventListener('blur', releaseAllHeldInputs);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') {
        releaseAllHeldInputs();
      }
    });

    window.addEventListener('gamepadconnected', (e) => {
      const name = e.gamepad?.id ? e.gamepad.id.split('(')[0].trim() : 'Controller';
      if (siteState.enabled) {
        showToast(`🎮 ${name} connected (${siteState.profile.name})`);
      }
      startPollingIfNeeded();
    });

    window.addEventListener('gamepaddisconnected', () => {
      releaseAllHeldInputs();
      showToast('Controller disconnected');
    });

    // Also start polling immediately so already-connected gamepads work once activated
    startPollingIfNeeded();
  }

  init();
})();
