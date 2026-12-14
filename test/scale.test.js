import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { DEVICE_BLUEPRINTS, buildDiscoveredDevices } from '../src/devices/index.js';
import { TRIGGERS, getScaleState, scale, sendScaleCommand } from '../src/devices/scale.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { SCALE_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig();
const flush = () => new Promise((resolve) => setImmediate(resolve));

function fakeLink() {
  const link = new EventEmitter();
  link.writes = [];
  link.connect = async () => {};
  link.write = async (buffer) => link.writes.push(buffer);
  link.disconnect = async () => {};
  return link;
}

const frame = (type, body) => {
  const payload = [body.length + 1, ...body];
  const sums = [0, 0];
  payload.forEach((b, i) => (sums[i % 2] += b));
  return Buffer.from([0xef, 0xdd, type, ...payload, sums[0] & 0xff, sums[1] & 0xff]);
};
const weightFrame = (tenths) => frame(12, [5, tenths & 0xff, tenths >> 8, 0, 0, 1, 0]);
const batteryFrame = (pct) => frame(8, [pct, pct]);

async function withSession(t, run, cfg = config) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const gladys = createFakeGladys();
  const link = fakeLink();
  const stop = scale.startPush(gladys, cfg, async () => link);
  await flush();
  try {
    await run({ gladys, link, tick: (ms) => t.mock.timers.tick(ms) });
  } finally {
    stop();
  }
}

test('the discovery payload is accepted and every feature has its columns', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  for (const feature of buildDiscoveredDevices(gladys, config).flatMap((d) => d.features)) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}.${key}`);
    }
  }
  assert.equal(DEVICE_BLUEPRINTS.length, 1);
});

test('connecting identifies, subscribes, and fires scale_connected', async (t) => {
  await withSession(t, async ({ gladys, link }) => {
    assert.equal(link.writes.length, 2, 'ident then subscribe');
    assert.equal(getScaleState().connected, true);
    assert.equal(gladys.fake.sceneEvents[0].key, TRIGGERS.CONNECTED);
    assert.ok(gladys.fake.widgetRefreshes.includes(SCALE_STATUS_WIDGET));
  });
});

test('readings are published as states, weight bursts are throttled', async (t) => {
  await withSession(t, async ({ gladys, link, tick }) => {
    link.emit('data', weightFrame(100));
    link.emit('data', weightFrame(150));
    link.emit('data', weightFrame(200));
    await flush();
    assert.equal(gladys.fake.states.length, 1, 'only the first reading goes out at once');
    tick(1000);
    await flush();
    assert.equal(gladys.fake.states.at(-1).state, 20, 'the last value of the burst follows');
    link.emit('data', batteryFrame(80));
    await flush();
    assert.equal(gladys.fake.states.at(-1).state, 80);
    assert.equal(getScaleState().battery, 80);
  });
});

test('battery_low fires once when crossing the threshold, and re-arms', async (t) => {
  await withSession(t, async ({ gladys, link }) => {
    const lows = () => gladys.fake.sceneEvents.filter((e) => e.key === TRIGGERS.BATTERY_LOW);
    link.emit('data', batteryFrame(40));
    link.emit('data', batteryFrame(15));
    link.emit('data', batteryFrame(14));
    await flush();
    assert.equal(lows().length, 1);
    assert.equal(lows()[0].data.battery, 15);
    link.emit('data', batteryFrame(90));
    link.emit('data', batteryFrame(10));
    await flush();
    assert.equal(lows().length, 2);
  });
});

test('trigger data only carries declared keys', async (t) => {
  await withSession(t, async ({ gladys, link }) => {
    link.emit('data', batteryFrame(5));
    await flush();
    for (const { key, data } of gladys.fake.sceneEvents) {
      const trigger = manifest.scene_triggers.find((x) => x.key === key);
      const declared = [...(trigger.fields ?? []), ...(trigger.variables ?? [])].map((f) => f.key);
      for (const k of Object.keys(data)) assert.ok(declared.includes(k), `${key}.${k}`);
    }
  });
});

test('a lost link fires scale_disconnected and reconnects later', async (t) => {
  await withSession(t, async ({ gladys, link, tick }) => {
    link.emit('close');
    await flush();
    assert.equal(getScaleState().connected, false);
    assert.ok(gladys.fake.sceneEvents.some((e) => e.key === TRIGGERS.DISCONNECTED));
    tick(30_000);
    await flush();
    assert.equal(getScaleState().connected, true);
  });
});

test('a failing Bluetooth stack leaves the scale disconnected, without throwing', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  const gladys = createFakeGladys();
  const stop = scale.startPush(gladys, config, async () => {
    throw new Error('no adapter');
  });
  await flush();
  assert.equal(getScaleState().connected, false);
  stop();
});

test('scene actions send the command, and report false when disconnected', async (t) => {
  const gladys = createFakeGladys();
  assert.deepEqual(await SCENE_ACTIONS.tare(gladys, { fields: {}, config }), { sent: false });
  await withSession(t, async ({ link }) => {
    const before = link.writes.length;
    for (const key of Object.keys(SCENE_ACTIONS)) {
      assert.deepEqual(await SCENE_ACTIONS[key](gladys, { fields: {}, config }), { sent: true });
    }
    assert.equal(link.writes.length, before + 4);
    await assert.rejects(sendScaleCommand('nope'));
  });
});

test('the tare button sends the tare command', async (t) => {
  await withSession(t, async ({ gladys, link }) => {
    const before = link.writes.length;
    const device = scale.buildDevice(gladys, config);
    const feature = device.features.find((f) => f.name === 'Tare');
    await scale.onSetValue(gladys, { feature, value: 1 });
    assert.equal(link.writes.length, before + 1);
    await assert.rejects(scale.onSetValue(gladys, { feature: device.features[0], value: 1 }));
  });
});

test('the widget content is valid, live tiles point at published features', async () => {
  const gladys = createFakeGladys();
  const content = await WIDGETS[SCALE_STATUS_WIDGET].get(gladys, { config });
  assert.deepEqual(validateWidgetContent(content), []);
  const ids = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  for (const c of content.components.filter((x) => x.device_feature)) {
    assert.ok(ids.has(c.device_feature));
  }
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, [SCALE_STATUS_WIDGET]);
});

test('widget buttons act, an unknown one is refused', async (t) => {
  const gladys = createFakeGladys();
  const widget = WIDGETS[SCALE_STATUS_WIDGET];
  await assert.rejects(widget.action(gladys, { actionKey: 'tare' }), /not connected/);
  await withSession(t, async ({ link }) => {
    const before = link.writes.length;
    await widget.action(gladys, { actionKey: 'tare' });
    assert.equal(link.writes.length, before + 1);
    await assert.rejects(widget.action(gladys, { actionKey: 'x' }), /Unknown/);
  });
});
