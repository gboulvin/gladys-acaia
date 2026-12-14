// Device registry: one blueprint per file, each exposing `key`,
// `deviceExternalId(gladys)`, `buildDevice(gladys, config)` and optionally
// `onSetValue`, `startPush` and `sceneTriggers`. Every feature carries `name`,
// `min`, `max`, `read_only` and `has_feedback`.

import { scale } from './scale.js';

export const DEVICE_BLUEPRINTS = [scale];

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = DEVICE_BLUEPRINTS.flatMap((bp) => bp.sceneTriggers ?? []);

export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}
