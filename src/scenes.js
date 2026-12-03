// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), handled here by key and registered
// by index.js with `gladys.onSceneAction`. Fields arrive resolved; a
// `"source": "devices"` field is the chosen device external_id. Throwing fails
// THIS action only. Scene TRIGGERS are fired by src/devices/index.js.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { FEATURE, commandDevice, programToApi, refreshAll } from './devices/index.js';
import { PROGRAMS } from './devices/thermostat.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async set_target_temperature(gladys, { fields, config }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device}`);
    await commandDevice(gladys, fields.device, FEATURE.TARGET, fields.temperature, config);
    return { target: Number(fields.temperature) };
  },

  async set_heating(gladys, { fields, config }) {
    logger.info(`Scene action set_heating <- ${fields.device}`);
    const on = fields.state === 'on';
    await commandDevice(gladys, fields.device, FEATURE.POWER_ON, on ? 1 : 0, config);
    return { heating: on };
  },

  async set_program(gladys, { fields, config }) {
    logger.info(`Scene action set_program <- ${fields.device}`);
    const program = PROGRAMS.find((p) => String(p.value) === String(fields.program));
    if (!program || !programToApi(program.value)) {
      throw new Error(`Unknown program ${fields.program}`);
    }
    await commandDevice(gladys, fields.device, FEATURE.PROGRAM, program.value, config);
    return { program: program.api };
  },

  async refresh_now(gladys, { config }) {
    logger.info('Scene action refresh_now');
    const raws = await refreshAll(gladys, config);
    return { thermostats: raws.length };
  },
};
