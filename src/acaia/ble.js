// -----------------------------------------------------------------------------
// Bluetooth Low Energy link to the scale.
//
// A link is an EventEmitter with `connect()`, `write(buffer)`, `disconnect()`,
// and the events `data` (Buffer) and `close`. The scale session only knows this
// shape, so the tests use a fake one.
//
// The BLE stack is the optional `@abandonware/noble` package, loaded only here:
// the sandboxed container must also be given access to the host Bluetooth
// adapter. When either is missing, `createBleLink` rejects with an explicit
// message, which the integration shows as "disconnected".
// -----------------------------------------------------------------------------

import { EventEmitter } from 'node:events';

// GATT service and characteristic of the Acaia scales (old and new firmwares).
const SERVICES = ['49535343fe7d4ae58fa99fafd205e455', 'ff12'];
const CHARACTERISTICS = ['49535343884143f4a8d4ecbe34729bb3', 'ff11', '2a80'];
const SCAN_TIMEOUT_MS = 20_000;

const normalize = (id) =>
  String(id ?? '')
    .replace(/[:-]/g, '')
    .toLowerCase();

export async function createBleLink(config) {
  let noble;
  try {
    ({ default: noble } = await import('@abandonware/noble'));
  } catch {
    throw new Error(
      'Bluetooth stack unavailable: install @abandonware/noble and expose the adapter',
    );
  }
  const link = new EventEmitter();
  let peripheral;
  let characteristic;

  link.connect = async () => {
    const wanted = normalize(config.address);
    peripheral = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        noble.stopScanning();
        reject(new Error('Scale not found over Bluetooth'));
      }, SCAN_TIMEOUT_MS);
      noble.on('discover', (found) => {
        const name = found.advertisement?.localName ?? '';
        const matches = wanted
          ? [found.address, found.id].some((id) => normalize(id) === wanted)
          : /^(acaia|lunar|pearl|pyxis|cinco|proch)/i.test(name);
        if (!matches) return;
        clearTimeout(timer);
        noble.stopScanning();
        resolve(found);
      });
      noble.startScanningAsync(SERVICES, false).catch(reject);
    });
    await peripheral.connectAsync();
    peripheral.once('disconnect', () => link.emit('close'));
    const { characteristics } = await peripheral.discoverSomeServicesAndCharacteristicsAsync(
      [],
      CHARACTERISTICS,
    );
    characteristic = characteristics[0];
    if (!characteristic) throw new Error('Acaia characteristic not found');
    characteristic.on('data', (data) => link.emit('data', data));
    await characteristic.subscribeAsync();
  };
  link.write = (buffer) => characteristic.writeAsync(buffer, true);
  link.disconnect = async () => {
    await peripheral?.disconnectAsync().catch(() => {});
  };
  return link;
}
