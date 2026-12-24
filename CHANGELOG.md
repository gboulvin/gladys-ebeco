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

## [1.1.0] - 2026-12-03

### Added

- First version of the Ebeco integration, created from the Gladys JavaScript template.
- Ebeco Connect cloud client (login, thermostats, commands) and one Gladys device per thermostat: heating switch, setpoint (temperature or power percentage), program, floor and room temperatures, relay, power and energy used today.
- Scene triggers `heating_changed` and `program_changed`, scene actions `set_target_temperature`, `set_heating`, `set_program` and `refresh_now`, and the `thermostats` dashboard widget.
- Configuration: account e-mail and password, setpoint type, refresh interval, and a login test button.
- Manifest texts and documentation in English, French, German and Spanish.

### Removed

- The template demo devices (weather station, plug, light, switch, motion sensor, camera), the Open-Meteo example and their tests.
- The local transport and the `GLADYS_PREFER_LOCAL` setting: the thermostats are only reachable through the cloud.

[Unreleased]: https://github.com/gboulvin/gladys-ebeco/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-ebeco/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-ebeco/releases/tag/v1.1.0
