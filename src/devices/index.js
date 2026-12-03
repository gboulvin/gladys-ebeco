// -----------------------------------------------------------------------------
// Device registry and dispatch helpers.
//
// The thermostats are DISCOVERED from the Ebeco account (one device each), and
// every cloud call goes through one client per credentials (rate limited API).
// The scene triggers are fired from the poll: when a thermostat's heating
// relay or program differs from the last value seen.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createClient } from '../ebeco.js';
import {
  DEVICE_TYPE,
  buildDevice,
  commandFor,
  ebecoIdOf,
  featureSuffixOf,
  programToApi,
  programToValue,
  statesOf,
} from './thermostat.js';

export { DEVICE_TYPE, FEATURE, PROGRAMS } from './thermostat.js';

// Scene trigger keys fired here: each must be declared in the manifest.
export const HEATING_CHANGED_TRIGGER = 'heating_changed';
export const PROGRAM_CHANGED_TRIGGER = 'program_changed';
export const SCENE_TRIGGER_KEYS = [HEATING_CHANGED_TRIGGER, PROGRAM_CHANGED_TRIGGER];

// --- Cloud client, one per credentials ---------------------------------------
let clientFactory = createClient;
let cached = { key: null, client: null };

/** Tests inject a client built on a fake fetch. */
export function setClientFactory(factory = createClient) {
  clientFactory = factory;
  cached = { key: null, client: null };
}

export function getClient(config) {
  const key = `${config.email}\n${config.password}`;
  if (cached.key !== key) {
    cached = { key, client: clientFactory({ email: config.email, password: config.password }) };
  }
  return cached.client;
}

// --- State memory, to detect the changes worth a scene event -----------------
const lastSeen = new Map();

export function resetMemory() {
  lastSeen.clear();
}

/**
 * Publish the states of a raw device, and fire the scene events for what
 * changed since the last reading (never on the first one: no change known).
 */
export async function publishRaw(gladys, raw) {
  const ids = gladys.externalIds(DEVICE_TYPE, String(raw.id));
  const states = statesOf(raw);
  await gladys.publishChangedStates(
    states.map(({ feature, state }) => ({
      device_feature_external_id: ids.feature(feature),
      state,
    })),
    { heartbeat: 30 * 60 * 1000 },
  );
  const previous = lastSeen.get(raw.id);
  const current = { relayOn: raw.relayOn === true, program: raw.selectedProgram };
  lastSeen.set(raw.id, current);
  if (!previous) {
    return;
  }
  const name = raw.displayName || `Ebeco ${raw.id}`;
  if (previous.relayOn !== current.relayOn) {
    await gladys.publishSceneEvent(HEATING_CHANGED_TRIGGER, {
      device: ids.device,
      device_name: name,
      heating: current.relayOn ? 'on' : 'off',
    });
  }
  if (previous.program !== current.program && programToValue(current.program) !== undefined) {
    await gladys.publishSceneEvent(PROGRAM_CHANGED_TRIGGER, {
      device: ids.device,
      device_name: name,
      program: String(programToValue(current.program)),
    });
  }
}

// --- Discovery ---------------------------------------------------------------

/** The discovery payload: one device per thermostat of the account. */
export async function buildDiscoveredDevices(gladys, config) {
  const client = getClient(config);
  const listed = await client.listDevices();
  const devices = [];
  for (const entry of listed) {
    // The list may carry less than the detail: read each thermostat.
    const raw = await client.getDevice(entry.id);
    devices.push(buildDevice(gladys, config, { ...entry, ...raw }));
  }
  return devices;
}

// --- Poll --------------------------------------------------------------------
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * The `onPoll` dispatcher, at the refresh interval the user chose
 * (`poll_frequency`, seconds). Resolves `true` when the device was read,
 * `false` when skipped. A read that throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    const id = ebecoIdOf(gladys, device);
    if (!id) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await refreshDevice(gladys, id, config);
    lastReads.set(device.external_id, now);
    return true;
  };
}

/** Read one thermostat from the cloud and publish it. Resolves the raw data. */
export async function refreshDevice(gladys, ebecoId, config) {
  const raw = await getClient(config).getDevice(ebecoId);
  await publishRaw(gladys, { ...raw, id: raw.id ?? ebecoId });
  return raw;
}

// --- Commands ----------------------------------------------------------------

async function sendChange(gladys, ebecoId, suffix, value, config) {
  const { changes, echo } = commandFor(suffix, value, config);
  await getClient(config).updateDevice(
    Number.isNaN(Number(ebecoId)) ? ebecoId : Number(ebecoId),
    changes,
  );
  const ids = gladys.externalIds(DEVICE_TYPE, String(ebecoId));
  // The cloud takes a while to relay the change to the thermostat: echo it
  // now, the next poll confirms it.
  for (const [feature, state] of echo) {
    await gladys.publishState(ids.feature(feature), state);
  }
}

/** A user command on a feature (onSetValue). */
export async function setFeatureValue(gladys, { device, feature, value, config }) {
  const ebecoId = ebecoIdOf(gladys, device);
  const suffix = ebecoId && featureSuffixOf(gladys, ebecoId, feature);
  if (!suffix) {
    throw new Error(`No command handler for ${feature.external_id}`);
  }
  await sendChange(gladys, ebecoId, suffix, value, config);
}

/** A command by device external id (scene actions, widget buttons). */
export async function commandDevice(gladys, externalId, suffix, value, config) {
  const ebecoId = ebecoIdOf(gladys, { external_id: externalId });
  if (!ebecoId) {
    throw new Error(`Unknown thermostat ${externalId}`);
  }
  await sendChange(gladys, ebecoId, suffix, value, config);
}

/** Read every thermostat of the account and publish it. Resolves the raws. */
export async function refreshAll(gladys, config) {
  const client = getClient(config);
  const raws = [];
  for (const entry of await client.listDevices()) {
    raws.push(await refreshDevice(gladys, entry.id, config));
  }
  return raws;
}

export { programToApi };
