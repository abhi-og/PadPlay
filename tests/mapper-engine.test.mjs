import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const KeyCodes = require('../shared/key-codes.js');
const Presets = require('../shared/presets.js');
const Mapper = require('../shared/mapper-engine.js');

function makeGamepad({ buttons = [], axes = [0, 0, 0, 0] } = {}) {
  const paddedButtons = Array.from({ length: 17 }, (_, i) => buttons[i] || { pressed: false, value: 0 });
  return {
    connected: true,
    id: 'Mock Controller',
    mapping: 'standard',
    buttons: paddedButtons,
    axes
  };
}

test('key-codes resolves standard keys and keyboard events', () => {
  const w = KeyCodes.getBinding('KeyW');
  assert.equal(w.code, 'KeyW');
  assert.equal(w.key, 'w');
  assert.equal(w.keyCode, 87);

  const custom = KeyCodes.bindingFromKeyboardEvent({
    code: 'BracketLeft',
    key: '[',
    keyCode: 219
  });
  assert.equal(custom.type, 'key');
  assert.equal(custom.code, 'BracketLeft');
  assert.equal(custom.label, '[');
});

test('presets resolve site settings and fallback to global defaults', () => {
  const config = Presets.getDefaultConfig();
  const defaultState = Presets.resolveSiteState(config, 'https://poki.com/en/g/game');
  assert.equal(defaultState.hostname, 'poki.com');
  assert.equal(defaultState.enabled, true);
  assert.equal(defaultState.profileId, 'wasd-mouse');

  config.siteSettings['poki.com'] = { enabled: false, profileId: 'platformer-arrows' };
  const overridden = Presets.resolveSiteState(config, 'poki.com');
  assert.equal(overridden.enabled, false);
  assert.equal(overridden.profileId, 'platformer-arrows');
  assert.equal(overridden.profile.buttons[2].code, 'KeyZ');
});

test('mapper emits press once on hold and release once on release', () => {
  const profile = Presets.createProfileFromPreset('wasd-mouse');
  const session = Mapper.createMapperSession();

  // Frame 1: press A (button 0 -> Space)
  const padPressed = makeGamepad({ buttons: { 0: { pressed: true, value: 1 } } });
  const r1 = session.update(padPressed, profile, 0.016);
  assert.equal(r1.actionsToPress.length, 1);
  assert.equal(r1.actionsToPress[0].binding.code, 'Space');
  assert.equal(r1.actionsToRelease.length, 0);

  // Frame 2: still holding A -> should NOT re-press Space
  const r2 = session.update(padPressed, profile, 0.016);
  assert.equal(r2.actionsToPress.length, 0);
  assert.equal(r2.actionsToRelease.length, 0);

  // Frame 3: release A -> should release Space once
  const padReleased = makeGamepad();
  const r3 = session.update(padReleased, profile, 0.016);
  assert.equal(r3.actionsToPress.length, 0);
  assert.equal(r3.actionsToRelease.length, 1);
  assert.equal(r3.actionsToRelease[0].binding.code, 'Space');
});

test('mapper handles analog trigger threshold and left stick deadzone', () => {
  const profile = Presets.createProfileFromPreset('wasd-mouse');
  const session = Mapper.createMapperSession();

  // Small stick drift inside deadzone (0.1 < 0.22) and light trigger touch (0.2 < 0.35)
  const driftPad = makeGamepad({
    buttons: { 7: { pressed: false, value: 0.2 } },
    axes: [0.1, -0.1, 0, 0]
  });
  const r1 = session.update(driftPad, profile, 0.016);
  assert.equal(r1.actionsToPress.length, 0);

  // Diagonal stick up-left + RT pulled past threshold
  const activePad = makeGamepad({
    buttons: { 7: { pressed: false, value: 0.7 } },
    axes: [-0.8, -0.8, 0, 0]
  });
  const r2 = session.update(activePad, profile, 0.016);
  const pressedIds = r2.actionsToPress.map((a) => a.actionId).sort();
  assert.deepEqual(pressedIds, ['key:KeyA', 'key:KeyW', 'mouse:0'].sort());
});

test('mapper supports right stick virtual mouse movement and releaseAll cleanup', () => {
  const profile = Presets.createProfileFromPreset('wasd-mouse');
  const session = Mapper.createMapperSession();

  const pad = makeGamepad({
    buttons: { 0: { pressed: true, value: 1 } },
    axes: [0, 0, 0.9, -0.5]
  });

  const r1 = session.update(pad, profile, 0.016);
  assert.ok(r1.mouseDelta);
  assert.equal(r1.mouseDelta.mode, 'mouse');
  assert.ok(r1.mouseDelta.dx > 0);
  assert.ok(r1.mouseDelta.dy < 0);

  const released = session.releaseAll();
  assert.equal(released.length, 1);
  assert.equal(released[0].binding.code, 'Space');
  assert.equal(session.getActiveActionIds().length, 0);
});

test('mapper supports custom non-standard axes', () => {
  const profile = Presets.createProfileFromPreset('platformer-arrows');
  profile.customAxes = [
    { axis: 5, direction: 1, threshold: 0.5, binding: KeyCodes.getBinding('KeyE') }
  ];
  const session = Mapper.createMapperSession();

  const pad = makeGamepad({ axes: [0, 0, 0, 0, 0, 0.8] });
  const r1 = session.update(pad, profile, 0.016);
  assert.equal(r1.actionsToPress.length, 1);
  assert.equal(r1.actionsToPress[0].binding.code, 'KeyE');
});
