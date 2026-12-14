# Acaia

Acaia connected coffee scale: weight, timer, battery

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Acaia** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

The scale is reached over **Bluetooth** from the machine running Gladys (local access, no cloud, no account). Switch the scale on and make sure no phone is connected to it: a scale talks to one device at a time.

- **Bluetooth address**: optional. Leave it empty to use the first Acaia scale found.
- **Low battery threshold (%)**: the level at which the _Low battery_ trigger fires (15 by default).

## Devices

One **Acaia scale** device with: _Weight (g)_, _Timer_ (seconds), _Battery_ (%) and a _Tare_ button.

## Scenes and dashboards

- **Triggers**: _Scale connected_, _Scale disconnected_, _Low battery_ (variable `battery`, fired once per discharge).
- **Actions**: _Tare the scale_, _Start the timer_, _Stop the timer_, _Reset the timer_. Each returns `sent`, which is false when the scale is not connected.
- **Widget** _Coffee scale_: live weight, timer and battery, Bluetooth status, and tare / timer buttons.

## Limits

The Bluetooth protocol follows the open-source library used by Home Assistant and has not been checked on every model. The container needs a Bluetooth stack and access to the host adapter; without them the integration stays _disconnected_ and says why in its logs.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-acaia/issues).
