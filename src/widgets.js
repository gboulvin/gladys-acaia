// Dashboard widget `scale_status`: live weight, timer and battery tiles
// (bound to the device features, so they follow the published states), the
// Bluetooth connection, and shortcut buttons.

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { scale, getScaleState, sendScaleCommand } from './devices/scale.js';

const logger = createLogger({ name: 'widgets' });

export const SCALE_STATUS_WIDGET = 'scale_status';

const ACTIONS = { TARE: 'tare', START_TIMER: 'start_timer', RESET_TIMER: 'reset_timer' };

const featureId = (gladys, config, index) =>
  scale.buildDevice(gladys, config).features[index].external_id;

export const WIDGETS = {
  [SCALE_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${SCALE_STATUS_WIDGET}`);
      const { connected } = getScaleState();
      return {
        // The connection row is computed: nudged on every change (see
        // refreshWidgets), the TTL is a safety net.
        ttl_seconds: 300,
        components: [
          {
            type: 'value',
            label: { en: 'Weight', fr: 'Poids', de: 'Gewicht', es: 'Peso' },
            icon: 'activity',
            device_feature: featureId(gladys, config, 0),
          },
          {
            type: 'value',
            label: { en: 'Timer', fr: 'Minuteur', de: 'Timer', es: 'Temporizador' },
            icon: 'clock',
            device_feature: featureId(gladys, config, 1),
          },
          {
            type: 'value',
            label: { en: 'Battery', fr: 'Batterie', de: 'Batterie', es: 'Batería' },
            icon: 'battery',
            device_feature: featureId(gladys, config, 2),
          },
          {
            type: 'status',
            items: [
              {
                label: { en: 'Bluetooth', fr: 'Bluetooth', de: 'Bluetooth', es: 'Bluetooth' },
                icon: 'bluetooth',
                value: connected
                  ? { en: 'Connected', fr: 'Connectée', de: 'Verbunden', es: 'Conectada' }
                  : {
                      en: 'Disconnected',
                      fr: 'Déconnectée',
                      de: 'Getrennt',
                      es: 'Desconectada',
                    },
                color: connected ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
              },
            ],
          },
          {
            type: 'button',
            label: { en: 'Tare', fr: 'Tarer', de: 'Tarieren', es: 'Tarar' },
            icon: 'target',
            style: 'secondary',
            action: { key: ACTIONS.TARE },
          },
          {
            type: 'button',
            label: {
              en: 'Start timer',
              fr: 'Lancer le minuteur',
              de: 'Timer starten',
              es: 'Iniciar temporizador',
            },
            icon: 'play',
            style: 'secondary',
            action: { key: ACTIONS.START_TIMER },
          },
          {
            type: 'button',
            label: {
              en: 'Reset timer',
              fr: 'Remettre à zéro',
              de: 'Timer zurücksetzen',
              es: 'Reiniciar temporizador',
            },
            icon: 'rotate-ccw',
            style: 'secondary',
            action: { key: ACTIONS.RESET_TIMER },
          },
        ],
      };
    },

    async action(gladys, { actionKey }) {
      logger.info(`onWidgetAction <- ${SCALE_STATUS_WIDGET}.${actionKey}`);
      if (!Object.values(ACTIONS).includes(actionKey)) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      if (!(await sendScaleCommand(actionKey))) {
        throw new Error('The scale is not connected');
      }
    },
  },
};

/** Ask the core to re-pull the widgets now (connection state changed). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
