import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  FEATURE,
  buildDiscoveredDevices,
  createPoller,
  setFeatureValue,
  HEATING_CHANGED_TRIGGER,
  PROGRAM_CHANGED_TRIGGER,
} from '../src/devices/index.js';
import { energyToday, statesOf } from '../src/devices/thermostat.js';
import { normalizeConfig } from '../src/config.js';
import { RAW, installFakeCloud } from './helpers.js';

const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });

test('one device per thermostat, accepted by Gladys', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, config);
  assert.equal(devices.length, 1);
  assert.equal(devices[0].name, 'Bathroom');
  assert.equal(devices[0].external_id, gladys.externalIds('thermostat', '4242').device);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 1);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  installFakeCloud();
  const [device] = await buildDiscoveredDevices(createFakeGladys(), config);
  for (const feature of device.features) {
    for (const column of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[column], undefined, `${feature.name}: ${column}`);
    }
    assert.ok(feature.min <= feature.max, `${feature.name}: min <= max`);
  }
});

test('the setpoint range follows the setpoint type', async () => {
  installFakeCloud();
  const rangeOf = async (cfg) => {
    const [device] = await buildDiscoveredDevices(createFakeGladys(), cfg);
    const f = device.features.find((x) => x.external_id.endsWith(FEATURE.TARGET));
    return [f.min, f.max, f.unit];
  };
  assert.deepEqual(await rangeOf(config), [5, 35, 'celsius']);
  assert.deepEqual(await rangeOf({ ...config, power_control: 'power' }), [0, 100, 'percent']);
});

test('statesOf follows the Home Assistant integration', () => {
  const states = Object.fromEntries(statesOf(RAW).map((s) => [s.feature, s.state]));
  assert.equal(states[FEATURE.FLOOR], 22.6, 'the decimals field wins');
  assert.equal(states[FEATURE.ROOM], 21);
  assert.equal(states[FEATURE.POWER], 800, 'installed effect while the relay is on');
  assert.equal(states[FEATURE.PROGRAM], 0);
  assert.equal(states[FEATURE.ENERGY_TODAY], 1.2);
  const idle = Object.fromEntries(
    statesOf({ ...RAW, relayOn: false }).map((s) => [s.feature, s.state]),
  );
  assert.equal(idle[FEATURE.POWER], 0);
  assert.equal(energyToday({ todaysOnMinutes: 30, installedEffect: 1000 }), 0.5);
});

test('the poller reads the cloud, publishes the states and honours the interval', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  const poll = createPoller();
  assert.equal(await poll(gladys, device, config), true);
  assert.ok(gladys.fake.states.length >= 8);
  assert.equal(await poll(gladys, device, config), false, 'not due yet');
  assert.equal(cloud.reads, 2, 'one read for the discovery, one for the poll');
});

test('scene events fire on a relay or program change, never on the first reading', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, config);
  const cfg = { ...config, poll_frequency: 60 };
  const poll = createPoller();
  await poll(gladys, device, cfg);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  cloud.device.relayOn = false;
  cloud.device.selectedProgram = 'Home';
  await poll(gladys, { ...device, external_id: device.external_id }, { ...cfg, poll_frequency: 0 });
  const keys = gladys.fake.sceneEvents.map((e) => e.key);
  assert.deepEqual(keys, [HEATING_CHANGED_TRIGGER, PROGRAM_CHANGED_TRIGGER]);
  assert.equal(gladys.fake.sceneEvents[0].data.heating, 'off');
  assert.equal(gladys.fake.sceneEvents[1].data.program, '1');
});

async function command(suffix, value, cfg = config) {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, cfg);
  const feature = device.features.find((f) => f.external_id.endsWith(suffix));
  await setFeatureValue(gladys, { device, feature, value, config: cfg });
  return { cloud, gladys };
}

test('a setpoint command switches the heating on and echoes the states', async () => {
  const { cloud, gladys } = await command(FEATURE.TARGET, 21);
  assert.deepEqual(cloud.updates, [{ id: 4242, changes: { powerOn: true, temperatureSet: 21 } }]);
  assert.equal(gladys.fake.states.at(-1).state, 21);
});

test('the heating and program commands map to the API values', async () => {
  const off = await command(FEATURE.POWER_ON, 0);
  assert.deepEqual(off.cloud.updates[0].changes, { powerOn: false });
  const week = await command(FEATURE.PROGRAM, 1);
  assert.deepEqual(week.cloud.updates[0].changes, { selectedProgram: 'Home' });
});

test('a setpoint the thermostat would refuse is rejected without a request', async () => {
  await assert.rejects(() => command(FEATURE.TARGET, 40), /between 5 and 35/);
  const power = normalizeConfig({ power_control: 'power', email: 'a@b.c', password: 'p' });
  await assert.rejects(() => command(FEATURE.TARGET, 33, power), /steps of 5/);
  const ok = await command(FEATURE.TARGET, 35, power);
  assert.equal(ok.cloud.updates[0].changes.temperatureSet, 35);
});

test('a read-only feature cannot be commanded', async () => {
  await assert.rejects(() => command(FEATURE.ROOM, 20), /read-only/);
});
