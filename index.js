// -----------------------------------------------------------------------------
// Entry point of the Ebeco integration for Gladys.
//
// SDK wiring only: the handlers are registered BEFORE connect(), the logic
// lives in src/. The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR from the environment.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, createPoller, setFeatureValue } from './src/devices/index.js';
import { createClient } from './src/ebeco.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

const NOT_CONFIGURED = {
  en: 'Enter your Ebeco Connect e-mail and password.',
  fr: 'Renseignez l’e-mail et le mot de passe Ebeco Connect.',
  de: 'Geben Sie E-Mail und Passwort von Ebeco Connect ein.',
  es: 'Introduzca el correo y la contraseña de Ebeco Connect.',
};

// Discovery needs the cloud: without credentials, publish an empty list.
async function publishDevices() {
  if (!config.email || !config.password) {
    await gladys.publishDiscoveredDevices([]);
    return;
  }
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered thermostats');
  await publishDevices();
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await setFeatureValue(gladys, { device, feature, value, config });
});

// --- Polling: Gladys polls once a minute, the poller applies the user's rate -
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest action: check the account from the Configuration screen --------
gladys.onAction('test_connection', async () => {
  if (!config.email || !config.password) {
    return NOT_CONFIGURED;
  }
  try {
    await createClient(config).testLogin();
  } catch (err) {
    logger.warn(`Connection test failed: ${err.message}`);
    return {
      en: 'Login refused: check the e-mail and password.',
      fr: 'Connexion refusée : vérifiez l’e-mail et le mot de passe.',
      de: 'Anmeldung abgelehnt: Prüfen Sie E-Mail und Passwort.',
      es: 'Inicio de sesión rechazado: compruebe el correo y la contraseña.',
    };
  }
  return {
    en: 'Connected to Ebeco Connect.',
    fr: 'Connecté à Ebeco Connect.',
    de: 'Mit Ebeco Connect verbunden.',
    es: 'Conectado a Ebeco Connect.',
  };
});

// --- Scene actions -----------------------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await reportStatus();
  refreshWidgets(gladys);
});

// Publish the thermostats (the setpoint range depends on the config) and
// report the status of the cloud account in the Configuration screen.
async function reportStatus() {
  if (!config.email || !config.password) {
    await gladys.setConnectionStatus(false, NOT_CONFIGURED);
    return;
  }
  try {
    await publishDevices();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error(`Ebeco Connect unreachable: ${err.message}`);
    await gladys.setConnectionStatus(false, {
      en: 'Ebeco Connect refused the login or is unreachable.',
      fr: 'Ebeco Connect a refusé la connexion ou est injoignable.',
      de: 'Ebeco Connect hat die Anmeldung abgelehnt oder ist nicht erreichbar.',
      es: 'Ebeco Connect rechazó el inicio de sesión o no está disponible.',
    });
  }
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await reportStatus();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Ebeco integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
