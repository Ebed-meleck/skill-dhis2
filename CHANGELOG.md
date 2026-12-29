# Changelog

## 1.1.0 - 2026-12-30

### Added

- Tested code examples: paged query, data store, Tracker loading, Dashboard plugin and Capture form field plugin.
- Guide for Tracker, Analytics, large volumes and slow networks, including parameters renamed in DHIS2 2.41 and removed in 2.42.
- Field notes from production apps and plugins.
- Plugin scaffolding with `@dhis2/create-app`, the `pluginType` table and common contract mistakes.
- Inspector warnings: missing `minDHIS2Version`, missing or invalid `pluginType`, minimum version below plugin support, undocumented `webpack` key.
- Tests, continuous integration and a weekly check of documentation links.

### Fixed

- The inspector command now uses the skill directory. The previous path failed when run from a user's project.
- The inspector no longer reads commented-out properties in `d2.config.*`, and no longer reports Jest only because App Platform is installed.
- The installer no longer copies `node_modules`, tests or CI files.
- Replaced a DHIS2 UI link that did not respond.

## 1.0.0 - 2026-07-11

- Initial release.
