// -----------------------------------------------------------------------------
// Dashboard widget `thermostats` (manifest `widgets`): the room temperature of
// each thermostat (live tile) and a status list (heating, program, setpoint),
// plus a refresh button. Registered by index.js with `gladys.onWidgetGet` and
// `gladys.onWidgetAction`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, getClient, refreshAll } from './devices/index.js';
import { setpointRange } from './devices/thermostat.js';

const logger = createLogger({ name: 'widgets' });

export const THERMOSTATS_WIDGET = 'thermostats';
const ACTIONS = { REFRESH: 'refresh' };
// The widget content has a size budget: show the first thermostats only.
const MAX_THERMOSTATS = 4;

const PROGRAM_LABELS = {
  Manual: { en: 'Manual', fr: 'Manuel', de: 'Manuell', es: 'Manual' },
  Home: {
    en: 'Week program',
    fr: 'Programme semaine',
    de: 'Wochenprogramm',
    es: 'Programa semanal',
  },
  Timer: { en: 'Timer', fr: 'Minuterie', de: 'Timer', es: 'Temporizador' },
};
const HEATING = {
  on: {
    value: { en: 'Heating', fr: 'Chauffe', de: 'Heizt', es: 'Calentando' },
    color: WIDGET_COLORS.WARNING,
  },
  idle: {
    value: { en: 'Idle', fr: 'En attente', de: 'Bereit', es: 'En espera' },
    color: WIDGET_COLORS.NEUTRAL,
  },
  off: {
    value: { en: 'Off', fr: 'Éteint', de: 'Aus', es: 'Apagado' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

const heatingOf = (raw) => (!raw.powerOn ? HEATING.off : raw.relayOn ? HEATING.on : HEATING.idle);

export const WIDGETS = {
  [THERMOSTATS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${THERMOSTATS_WIDGET}`);
      if (!config.email || !config.password) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'Enter your Ebeco Connect account in the integration settings.',
                fr: "Renseignez votre compte Ebeco Connect dans la configuration de l'intégration.",
                de: 'Geben Sie Ihr Ebeco-Connect-Konto in den Einstellungen der Integration ein.',
                es: 'Introduzca su cuenta de Ebeco Connect en la configuración de la integración.',
              },
            },
          ],
        };
      }
      const client = getClient(config);
      const entries = (await client.listDevices()).slice(0, MAX_THERMOSTATS);
      const components = [];
      const items = [];
      for (const entry of entries) {
        const raw = { ...entry, ...(await client.getDevice(entry.id)) };
        const ids = gladys.externalIds('thermostat', String(entry.id));
        const name = raw.displayName || `Ebeco ${entry.id}`;
        components.push({
          type: 'value',
          label: name,
          icon: 'thermometer',
          device_feature: ids.feature(FEATURE.ROOM),
        });
        const range = setpointRange(config);
        const setpoint = `${raw.temperatureSet}${range.unit === 'percent' ? ' %' : ' °C'}`;
        const program = PROGRAM_LABELS[raw.selectedProgram];
        items.push({
          label: name,
          icon: 'flame',
          ...heatingOf(raw),
        });
        items.push({
          label: {
            en: `${name}: setpoint`,
            fr: `${name} : consigne`,
            de: `${name}: Sollwert`,
            es: `${name}: consigna`,
          },
          icon: 'target',
          value: program
            ? Object.fromEntries(Object.entries(program).map(([l, p]) => [l, `${setpoint} · ${p}`]))
            : setpoint,
          color: WIDGET_COLORS.NEUTRAL,
        });
      }
      if (items.length > 0) {
        components.push({ type: 'status', items: items.slice(0, 8) });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH, params: {} },
      });
      return { ttl_seconds: 120, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${THERMOSTATS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshAll(gladys, config);
        return { en: 'Refreshed.', fr: 'Rafraîchi.', de: 'Aktualisiert.', es: 'Actualizado.' };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Nudge the core to re-pull every widget now (config changed, reconnected). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
