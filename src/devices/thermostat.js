// -----------------------------------------------------------------------------
// Device type: EBECO THERMOSTAT (EB-Therm 500 and the other Ebeco Connect
// thermostats). One Gladys device per thermostat of the account. The platform
// id is the numeric device id given by the Ebeco cloud: stable, never the name.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'thermostat';
// Device param holding the Ebeco id, to route a command without a lookup.
export const ID_PARAM = 'ebeco_id';

// Suffixes of the feature external ids: forever, like every external id.
export const FEATURE = {
  POWER_ON: 'power-on',
  TARGET: 'target-temperature',
  PROGRAM: 'program',
  RELAY: 'relay',
  FLOOR: 'temperature-floor',
  ROOM: 'temperature-room',
  POWER: 'power',
  ENERGY_TODAY: 'energy-today',
};

// Programs of the thermostat. The API calls the week program "Home".
export const PROGRAMS = [
  { value: 0, api: 'Manual', label: 'Manual' },
  { value: 1, api: 'Home', label: 'Week program' },
  { value: 2, api: 'Timer', label: 'Timer' },
];

export const programToValue = (api) => PROGRAMS.find((p) => p.api === api)?.value;
export const programToApi = (value) => PROGRAMS.find((p) => p.value === Number(value))?.api;

/** The setpoint range and step: a temperature, or a power share in power mode. */
export function setpointRange(config) {
  return config.power_control === 'power'
    ? { min: 0, max: 100, step: 5, unit: DEVICE_FEATURE_UNITS.PERCENT }
    : { min: 5, max: 35, step: 1, unit: DEVICE_FEATURE_UNITS.CELSIUS };
}

// The API gives whole degrees, and a `...Decimals` field when it has more.
const reading = (raw, name) => raw[`${name}Decimals`] ?? raw[name];

/** Energy used today, in kWh: minutes on today × installed effect. */
export function energyToday(raw) {
  const minutes = Number(raw.todaysOnMinutes ?? 0);
  const watts = Number(raw.installedEffect ?? 0);
  return Math.round((minutes / 60) * (watts / 1000) * 100) / 100;
}

/** The feature states to publish for a raw device: [{ feature, state }]. */
export function statesOf(raw) {
  const states = [];
  const add = (feature, state) => {
    if (typeof state === 'number' && Number.isFinite(state)) {
      states.push({ feature, state });
    }
  };
  const relayOn = raw.relayOn === true;
  add(FEATURE.POWER_ON, raw.powerOn ? 1 : 0);
  add(FEATURE.TARGET, Number(raw.temperatureSet));
  add(FEATURE.PROGRAM, programToValue(raw.selectedProgram));
  add(FEATURE.RELAY, relayOn ? 1 : 0);
  add(FEATURE.FLOOR, Number(reading(raw, 'temperatureFloor')));
  add(FEATURE.ROOM, Number(reading(raw, 'temperatureRoom')));
  // Same rule as the Home Assistant integration: the installed effect while
  // the relay is closed, nothing otherwise.
  add(FEATURE.POWER, relayOn ? Number(raw.installedEffect ?? 0) : 0);
  add(FEATURE.ENERGY_TODAY, energyToday(raw));
  return states;
}

/** The discovery payload of one thermostat. */
export function buildDevice(gladys, config, raw) {
  const ids = gladys.externalIds(DEVICE_TYPE, String(raw.id));
  const range = setpointRange(config);
  const readOnly = { read_only: true, has_feedback: false, keep_history: true };
  const temperature = (suffix, name) => ({
    name,
    external_id: ids.feature(suffix),
    category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
    type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
    unit: DEVICE_FEATURE_UNITS.CELSIUS,
    min: -50,
    max: 100,
    ...readOnly,
  });
  return {
    name: raw.displayName || `Ebeco ${raw.id}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    params: [{ name: ID_PARAM, value: String(raw.id) }],
    features: [
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.POWER_ON),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: config.power_control === 'power' ? 'Power setpoint' : 'Setpoint',
        external_id: ids.feature(FEATURE.TARGET),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.TARGET_TEMPERATURE,
        unit: range.unit,
        min: range.min,
        max: range.max,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Program',
        external_id: ids.feature(FEATURE.PROGRAM),
        category: DEVICE_FEATURE_CATEGORIES.THERMOSTAT,
        type: DEVICE_FEATURE_TYPES.THERMOSTAT.PRESET,
        min: 0,
        max: PROGRAMS.length - 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
        supported_options: PROGRAMS.map(({ value, label }) => ({ value, label })),
      },
      {
        name: 'Heating relay',
        external_id: ids.feature(FEATURE.RELAY),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        ...readOnly,
      },
      temperature(FEATURE.FLOOR, 'Floor temperature'),
      temperature(FEATURE.ROOM, 'Room temperature'),
      {
        name: 'Power',
        external_id: ids.feature(FEATURE.POWER),
        category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
        type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.POWER,
        unit: DEVICE_FEATURE_UNITS.WATT,
        min: 0,
        max: 10000,
        ...readOnly,
      },
      {
        name: 'Energy used today',
        external_id: ids.feature(FEATURE.ENERGY_TODAY),
        category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
        type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.INDEX_TODAY,
        unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
        min: 0,
        max: 1000,
        ...readOnly,
      },
    ],
  };
}

/** The Ebeco id of a Gladys device (its param, else parsed from the id). */
export function ebecoIdOf(gladys, device) {
  const param = device.params?.find((p) => p.name === ID_PARAM)?.value;
  if (param) {
    return param;
  }
  const prefix = gladys.externalIds(DEVICE_TYPE, '').device;
  return device.external_id.startsWith(prefix) ? device.external_id.slice(prefix.length) : null;
}

/** Which FEATURE suffix a feature external id is, or undefined. */
export function featureSuffixOf(gladys, ebecoId, feature) {
  const ids = gladys.externalIds(DEVICE_TYPE, String(ebecoId));
  return Object.values(FEATURE).find((suffix) => ids.feature(suffix) === feature.external_id);
}

/**
 * Translate a user command into the API changes, and the states to echo.
 * Throws on a value the thermostat would refuse.
 */
export function commandFor(suffix, value, config) {
  if (suffix === FEATURE.POWER_ON) {
    const on = Number(value) === 1;
    return { changes: { powerOn: on }, echo: [[FEATURE.POWER_ON, on ? 1 : 0]] };
  }
  if (suffix === FEATURE.TARGET) {
    const { min, max, step } = setpointRange(config);
    const target = Number(value);
    if (!Number.isFinite(target) || target < min || target > max || target % step !== 0) {
      throw new Error(`Setpoint must be between ${min} and ${max}, in steps of ${step}`);
    }
    // Setting a setpoint also switches the heating on, like the Ebeco app.
    return {
      changes: { powerOn: true, temperatureSet: target },
      echo: [
        [FEATURE.POWER_ON, 1],
        [FEATURE.TARGET, target],
      ],
    };
  }
  if (suffix === FEATURE.PROGRAM) {
    const api = programToApi(value);
    if (!api) {
      throw new Error(`Unknown program ${value}`);
    }
    return { changes: { selectedProgram: api }, echo: [[FEATURE.PROGRAM, Number(value)]] };
  }
  throw new Error(`Feature ${suffix} is read-only`);
}
