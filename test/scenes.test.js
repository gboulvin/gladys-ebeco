import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCENE_TRIGGER_KEYS } from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';
import { installFakeCloud } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });
const deviceId = (gladys) => gladys.externalIds('thermostat', '4242').device;
const outputsOf = (key) =>
  manifest.scene_actions.find((a) => a.key === key).outputs.map((o) => o.key);

test('set_target_temperature changes the setpoint', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const out = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device: deviceId(gladys), temperature: 22 },
    config,
  });
  assert.deepEqual(out, { target: 22 });
  assert.equal(cloud.updates[0].changes.temperatureSet, 22);
});

test('set_heating and set_program send the matching change', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const device = deviceId(gladys);
  assert.deepEqual(
    await SCENE_ACTIONS.set_heating(gladys, { fields: { device, state: 'off' }, config }),
    {
      heating: false,
    },
  );
  assert.deepEqual(
    await SCENE_ACTIONS.set_program(gladys, { fields: { device, program: '2' }, config }),
    {
      program: 'Timer',
    },
  );
  assert.deepEqual(
    cloud.updates.map((u) => u.changes),
    [{ powerOn: false }, { selectedProgram: 'Timer' }],
  );
});

test('a scene action on an unknown program or thermostat fails', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  await assert.rejects(() =>
    SCENE_ACTIONS.set_program(gladys, {
      fields: { device: deviceId(gladys), program: '9' },
      config,
    }),
  );
  await assert.rejects(() =>
    SCENE_ACTIONS.set_heating(gladys, { fields: { device: 'ext:other', state: 'on' }, config }),
  );
});

test('refresh_now reads every thermostat', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  assert.deepEqual(await SCENE_ACTIONS.refresh_now(gladys, { fields: {}, config }), {
    thermostats: 1,
  });
  assert.ok(gladys.fake.states.length > 0);
});

test('the action outputs are all declared in the manifest', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  const device = deviceId(gladys);
  const calls = {
    set_target_temperature: { device, temperature: 20 },
    set_heating: { device, state: 'on' },
    set_program: { device, program: '0' },
    refresh_now: {},
  };
  for (const [key, fields] of Object.entries(calls)) {
    const out = await SCENE_ACTIONS[key](gladys, { fields, config });
    for (const k of Object.keys(out)) assert.ok(outputsOf(key).includes(k), `${key}.${k}`);
  }
});

test('the fired trigger data only carries declared keys', async () => {
  const { publishRaw, resetMemory } = await import('../src/devices/index.js');
  const { RAW } = await import('./helpers.js');
  resetMemory();
  const gladys = createFakeGladys();
  await publishRaw(gladys, RAW);
  await publishRaw(gladys, { ...RAW, relayOn: false, selectedProgram: 'Timer' });
  assert.equal(gladys.fake.sceneEvents.length, 2);
  for (const event of gladys.fake.sceneEvents) {
    const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
    const declared = new Set([
      ...trigger.fields.map((f) => f.key),
      ...trigger.variables.map((v) => v.key),
    ]);
    for (const k of Object.keys(event.data)) assert.ok(declared.has(k), `${event.key}.${k}`);
  }
  assert.deepEqual(
    SCENE_TRIGGER_KEYS,
    manifest.scene_triggers.map((t) => t.key),
  );
});
