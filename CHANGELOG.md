# Changelog

All notable changes to `@arpadroid/module` are documented in this file.

## 1.1.3 - 2026-12-30

### Changed

- Synchronized every package version at `1.1.3`.
- Replaced local development file references with registry-resolvable ranges: `@arpadroid/module` at `^1.1.2` and other internal packages at `^1.1.0`.

## 1.1.2 - 2026-12-30

### Changed

- Published the corrected lint toolchain without TypeScript ESLint, functional linting, or SonarJS, preserving TypeScript 7 support and clean consumer installs.

## 1.1.1 - 2026-12-30

### Added

- Added workspace commands to clean, install, and update Arpadroid projects together.
- Added a prepublish verification workflow covering clean, install, build, type, lint, and test steps.

### Changed

- Removed unused TypeScript ESLint integrations and the incompatible SonarJS plugin from the JavaScript lint toolchain.
- Added install-script approval for the local module package used by the test fixture.

### Fixed

- Improved macOS compatibility for project initialization and workspace scripts.
- Stabilized Rollup watch mode by delaying rebuilds, caching dependency file discovery, and rebuilding i18n assets when dependency translations change.
- Prevented slim dependency builds from starting duplicate watch processes and made manifest and type rebuilds respond to the relevant file changes.
- Improved Storybook refresh behavior and Vite filesystem access for local Arpadroid workspaces.
- Fixed Storybook failure reporting and increased the browser test timeout to reduce Safari test flakiness.

## 1.1.0 - 2026-12-25

### Changed

- Aligned this package and its `@arpadroid` dependency requirements with the coordinated `1.1.0` release.
