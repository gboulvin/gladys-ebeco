// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module provides the defaults (they MUST
// match the manifest `default` values) and normalizes the received object.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // 'thermostat': the setpoint is a temperature (5-35 °C); 'power': the
  // EB-Therm 500 runs as a power regulator and the setpoint is a percentage.
  power_control: 'thermostat',
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    power_control: raw.power_control === 'power' ? 'power' : 'thermostat',
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}
