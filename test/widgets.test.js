import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { THERMOSTATS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { installFakeCloud } from './helpers.js';

const config = normalizeConfig({ email: 'a@b.c', password: 'pw' });
const widget = WIDGETS[THERMOSTATS_WIDGET];
const getContent = (gladys, cfg = config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: cfg });

test('the thermostats content is rendered exactly as sent', async () => {
  installFakeCloud();
  const content = await getContent(createFakeGladys());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.ok(content.components.some((c) => c.type === 'status'));
  assert.ok(content.components.some((c) => c.type === 'button'));
});

test('the live tile references a feature the integration publishes', async () => {
  installFakeCloud();
  const gladys = createFakeGladys();
  const featureIds = new Set(
    (await buildDiscoveredDevices(gladys, config)).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await getContent(gladys)).components.filter((c) => c.device_feature);
  assert.equal(tiles.length, 1);
  assert.ok(featureIds.has(tiles[0].device_feature));
});

test('without credentials the widget asks to configure the account', async () => {
  const content = await getContent(createFakeGladys(), normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the refresh button reads the thermostats; an unknown action throws', async () => {
  const cloud = installFakeCloud();
  const gladys = createFakeGladys();
  const toast = await widget.action(gladys, {
    actionKey: 'refresh',
    params: {},
    settings: {},
    config,
  });
  assert.ok(toast.en);
  assert.ok(cloud.reads >= 1);
  await assert.rejects(() => widget.action(gladys, { actionKey: 'nope', config }));
});

test('refreshWidgets nudges every declared widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, [THERMOSTATS_WIDGET]);
});
