# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-14

### Added

- First version of the Acaia integration, created from the Gladys JavaScript template.
- Acaia scale device over Bluetooth: weight, timer, battery and a tare button, with automatic reconnection.
- Scene triggers `scale_connected`, `scale_disconnected` and `battery_low`.
- Scene actions to tare the scale and to start, stop and reset its timer.
- `scale_status` dashboard widget with live weight, timer, battery, Bluetooth status and shortcuts.
- Manifest texts and documentation in English, French, German and Spanish; cover image.

### Removed

- The template demo devices (weather station, plug, light, switch, motion sensor, camera) and their manifest entries.

[Unreleased]: https://github.com/gboulvin/gladys-acaia/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-acaia/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-acaia/releases/tag/v1.1.0
