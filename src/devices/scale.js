// -----------------------------------------------------------------------------
// Device type: ACAIA SCALE (weight, timer, battery, tare).
//
// The scale pushes its readings over Bluetooth: there is no polling. The
// session connects when the integration connects to Gladys, reconnects after a
// loss, publishes the readings as device states, and fires the scene triggers
// declared in the manifest (`scale_connected`, `scale_disconnected`,
// `battery_low`).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { commands, createParser } from '../acaia/protocol.js';
import { createBleLink } from '../acaia/ble.js';

const DEVICE_TYPE = 'acaia-scale';
const logger = createLogger({ name: DEVICE_TYPE });

// External ids are forever. Without a stable id from the scale, one device
// stands for "the" scale of the home; a second scale would need its own id.
const PLATFORM_DEVICE_ID = 'default';

const FEATURE = { WEIGHT: 'weight', TIMER: 'timer', BATTERY: 'battery', TARE: 'tare' };

export const TRIGGERS = {
  CONNECTED: 'scale_connected',
  DISCONNECTED: 'scale_disconnected',
  BATTERY_LOW: 'battery_low',
};

// Commands the scene actions, the widget and the tare button can send.
export const SCALE_COMMANDS = {
  tare: commands.tare,
  start_timer: commands.startTimer,
  stop_timer: commands.stopTimer,
  reset_timer: commands.resetTimer,
};

const HEARTBEAT_MS = 3000; // the scale drops a link that stays silent
const RECONNECT_MS = 30_000;
const WEIGHT_PUBLISH_MS = 1000; // a weighing streams several readings a second

// Live state of the session, shared with the widget and the scene actions.
const session = {
  link: undefined,
  connected: false,
  weight: undefined,
  timer: undefined,
  battery: undefined,
};

export function getScaleState() {
  const { connected, weight, timer, battery } = session;
  return { connected, weight, timer, battery };
}

/**
 * Send a command to the connected scale. Resolves `false` when there is no
 * link (the scene action reports it instead of failing the scene).
 */
export async function sendScaleCommand(name) {
  const build = SCALE_COMMANDS[name];
  if (!build) throw new Error(`Unknown scale command: ${name}`);
  if (!session.connected || !session.link) return false;
  await session.link.write(build());
  return true;
}

export const scale = {
  key: DEVICE_TYPE,
  sceneTriggers: Object.values(TRIGGERS),

  deviceExternalId(gladys) {
    return gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID).device;
  },

  buildDevice(gladys) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    return {
      name: 'Acaia scale',
      external_id: ids.device,
      features: [
        {
          // The SDK has no weight category or gram unit: a counter, the unit
          // is in the name.
          name: 'Weight (g)',
          external_id: ids.feature(FEATURE.WEIGHT),
          category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
          type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
          min: -3000,
          max: 3000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          name: 'Timer',
          external_id: ids.feature(FEATURE.TIMER),
          category: DEVICE_FEATURE_CATEGORIES.DURATION,
          type: DEVICE_FEATURE_TYPES.DURATION.DECIMAL,
          unit: DEVICE_FEATURE_UNITS.SECONDS,
          min: 0,
          max: 36000,
          read_only: true,
          has_feedback: false,
          keep_history: false,
        },
        {
          name: 'Battery',
          external_id: ids.feature(FEATURE.BATTERY),
          category: DEVICE_FEATURE_CATEGORIES.BATTERY,
          type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
          unit: DEVICE_FEATURE_UNITS.PERCENT,
          min: 0,
          max: 100,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          name: 'Tare',
          external_id: ids.feature(FEATURE.TARE),
          category: DEVICE_FEATURE_CATEGORIES.BUTTON,
          type: DEVICE_FEATURE_TYPES.BUTTON.CLICK,
          min: 0,
          max: 1,
          read_only: false,
          has_feedback: false,
          keep_history: false,
        },
      ],
    };
  },

  async onSetValue(gladys, { feature }) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    if (feature.external_id !== ids.feature(FEATURE.TARE)) {
      throw new Error(`Feature ${feature.external_id} cannot be controlled`);
    }
    if (!(await sendScaleCommand('tare'))) throw new Error('The scale is not connected');
  },

  /**
   * Keep a link to the scale. `createLink` is injectable for the tests.
   * Returns the cleanup function.
   */
  startPush(gladys, config, createLink = createBleLink) {
    const ids = gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
    let stopped = false;
    let reconnectTimer;
    let heartbeat;
    let flushTimer;
    let pendingWeight;
    let batteryLowSent = false;

    const publish = (feature, state) =>
      gladys
        .publishState(ids.feature(feature), state)
        .catch((err) => logger.error(`publishState ${feature} failed`, err));
    const fire = (key, data = {}) =>
      gladys
        .publishSceneEvent(key, { device: ids.device, ...data })
        .catch((err) => logger.error(`publishSceneEvent ${key} failed`, err));

    const flushWeight = () => {
      flushTimer = undefined;
      if (pendingWeight === undefined) return;
      publish(FEATURE.WEIGHT, pendingWeight);
      pendingWeight = undefined;
    };

    const onReading = (reading) => {
      if (reading.weight !== undefined && reading.weight !== session.weight) {
        session.weight = reading.weight;
        pendingWeight = reading.weight;
        // Leading edge now, trailing edge for the last value of a burst.
        if (flushTimer === undefined) {
          flushWeight();
          flushTimer = setTimeout(flushWeight, WEIGHT_PUBLISH_MS);
        }
      }
      if (reading.timer !== undefined && reading.timer !== session.timer) {
        session.timer = reading.timer;
        publish(FEATURE.TIMER, reading.timer);
      }
      if (reading.battery !== undefined && reading.battery !== session.battery) {
        session.battery = reading.battery;
        publish(FEATURE.BATTERY, reading.battery);
        const threshold = Number(config.battery_low_threshold);
        if (reading.battery <= threshold && !batteryLowSent) {
          batteryLowSent = true;
          fire(TRIGGERS.BATTERY_LOW, { battery: reading.battery });
        } else if (reading.battery > threshold) {
          batteryLowSent = false; // re-armed once the battery has been charged
        }
      }
    };

    const markDisconnected = () => {
      clearInterval(heartbeat);
      heartbeat = undefined;
      const wasConnected = session.connected;
      session.connected = false;
      session.link = undefined;
      if (wasConnected) {
        fire(TRIGGERS.DISCONNECTED);
        gladys.requestWidgetRefresh('scale_status');
      }
    };

    const scheduleReconnect = () => {
      if (stopped || reconnectTimer) return;
      reconnectTimer = setTimeout(() => {
        reconnectTimer = undefined;
        connect();
      }, RECONNECT_MS);
    };

    async function connect() {
      let link;
      try {
        link = await createLink(config);
        const parse = createParser();
        link.on('data', (chunk) => parse(chunk).forEach(onReading));
        link.on('close', () => {
          markDisconnected();
          scheduleReconnect();
        });
        await link.connect();
        if (stopped) {
          await link.disconnect();
          return;
        }
        await link.write(commands.ident());
        await link.write(commands.subscribe());
        session.link = link;
        session.connected = true;
        batteryLowSent = false;
        heartbeat = setInterval(() => {
          link.write(commands.heartbeat()).catch((err) => logger.warn('Heartbeat failed', err));
        }, HEARTBEAT_MS);
        logger.info('Scale connected');
        fire(TRIGGERS.CONNECTED);
        gladys.requestWidgetRefresh('scale_status');
      } catch (err) {
        // The message never carries secrets: only a BLE address at worst.
        logger.warn(`Scale connection failed: ${err.message}`);
        await link?.disconnect?.().catch(() => {});
        markDisconnected();
        scheduleReconnect();
      }
    }

    connect();

    return () => {
      stopped = true;
      clearTimeout(reconnectTimer);
      clearTimeout(flushTimer);
      const { link } = session;
      markDisconnectedQuietly();
      link?.disconnect?.().catch(() => {});
    };

    // On shutdown no event is fired: the integration is stopping.
    function markDisconnectedQuietly() {
      clearInterval(heartbeat);
      session.connected = false;
      session.link = undefined;
    }
  },
};
