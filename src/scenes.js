// Scene actions, keyed by the manifest `scene_actions` keys. Each one sends a
// command to the scale and returns the declared output `sent`: false when the
// scale is not connected, so the scene author can gate on it. Never fire a
// scene event as a consequence of an action (a scene could loop).

import { createLogger } from '@gladysassistant/integration-sdk';
import { sendScaleCommand } from './devices/scale.js';

const logger = createLogger({ name: 'scenes' });

const commandAction = (command) => async () => {
  logger.info(`Scene action ${command}`);
  return { sent: await sendScaleCommand(command) };
};

export const SCENE_ACTIONS = {
  tare: commandAction('tare'),
  start_timer: commandAction('start_timer'),
  stop_timer: commandAction('stop_timer'),
  reset_timer: commandAction('reset_timer'),
};
