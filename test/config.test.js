import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps the user values and trims the e-mail', () => {
  const config = normalizeConfig({
    email: ' me@example.com ',
    password: 'pw',
    power_control: 'power',
  });
  assert.equal(config.email, 'me@example.com');
  assert.equal(config.password, 'pw');
  assert.equal(config.power_control, 'power');
});

test('normalizeConfig coerces the refresh interval and rejects unknown setpoint types', () => {
  const config = normalizeConfig({ poll_frequency: '600', power_control: 'bogus' });
  assert.equal(config.poll_frequency, 600);
  assert.equal(config.power_control, 'thermostat');
});
