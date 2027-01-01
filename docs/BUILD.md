# 🛠️ Build System Reference - **_`@arpadroid/module`_**

> **_Links:_** &nbsp;&nbsp; [🛠️ Build System](#build-system) &nbsp;|&nbsp;
> [⚙️ Build Configuration](#buildconfigtype) &nbsp;|&nbsp;
> [📤 Build Interface](#buildinterface)

> **_Resources:_** &nbsp;&nbsp; 📖 [CLI](CLI.md) / [API](API.md) &nbsp;|&nbsp; 📝 [Changelog](../CHANGELOG.md) &nbsp;|&nbsp; 🤝 [Contributing](../README.md#contributing)

<details class="toc">
<summary><strong>📑 Table Of Contents</strong></summary>

- [Features](#features)
- [Build System](#build-system)
    - [Project Structure](#1-packagejson)
    - [Project Configuration](#2-srcarpadroidconfigjs)
    - [Rollup Configuration](#3-srcrollupconfigmjs)
    - [Build Sequence](#4-build-sequence)
- [Build Configuration](#buildconfigtype)
    - [Resolution and Precedence](#resolution-and-precedence)
    - [Build Stages](#build-stages)
    - [JavaScript and Rollup](#javascript-and-rollup)
    - [Styles and Assets](#styles-and-assets)
    - [Types](#types)
    - [Manifest](#manifest)
    - [Storybook and Tests](#storybook-and-tests)
    - [Project and Hooks](#project-and-hooks)
    - [Reserved or Internal Fields](#reserved-or-internal-fields)
- [Build Interface](#buildinterface)
    - [Default JavaScript Build](#default-javascript-build)

</details>

## ✨ Features

- 🌀 **Rollup ESM builds** with dependency bundling, peer externalization, minification, gzip, and aliases
- 🔗 **Dependency-aware builds** for local `@arpadroid/*` packages
- 🎨 **CSS/SCSS themes** through `@arpadroid/style-bun`
- 🌐 **Namespaced i18n compilation** from `*.i18n.*.json` files
- 🔷 **TypeScript declaration generation** and optional deferred dependency type builds
- 🧩 **Custom Elements Manifest** generation and Storybook integration
- 👁️ **Watch mode** for Rollup, types, manifests, styles, and local dependencies
- 🪝 **Build and test hooks** for project-specific orchestration

<br/>

<div id="build-system"></div>

## 🛠️ Build System

Run builds with the **`arpadroid-build`** CLI command (see [CLI Reference](CLI.md)) or programmatically through `Project.build()` (see [API Reference](API.md)).

A build is split between two cooperating layers:

1. **`Project` orchestration** resolves the package, dependencies, build configuration, assets, types, manifests, hooks, and watchers.
2. **`getBuild()` / Rollup** creates the JavaScript and declaration Rollup targets exported by `src/rollup.config.mjs`.

### 1. **`package.json`**

Expose the commands your workflow needs:

```json
{
    "scripts": {
        "build": "arpadroid-build --minify",
        "dev": "arpadroid-build --watch --storybook",
        "check:types": "arpadroid-check-types"
    }
}
```

The CLI reads the current project's unscoped name from `package.json`, so run commands from the package root. See the [CLI Reference](CLI.md) for the implemented flags.

### 2. **`src/arpadroid.config.js`**

This file supplies persistent project settings. It is optional; the defaults below are used when no file exists. The export must be a default object:

```javascript
export default {
    buildType: 'uiComponent',
    buildDeps: true,
    buildJS: true,
    buildStyles: true,
    buildI18n: true,
    buildTypes: true,
    buildManifest: true,
    minify: true,
    deps: ['ui', 'tools'],
    external: ['context'],
    style_patterns: 'fields/**/*',
    storybook_port: 6005
};
```

The default lookup path is `src/arpadroid.config.js`. A project can set `configPath` before loading its file config to use another location.

### 3. **`src/rollup.config.mjs`**

For JavaScript output, export one or more Rollup configurations from `src/rollup.config.mjs`. `getBuild()` accepts the project name and an optional `BuildConfigType` object:

```javascript
import { getBuild, isSlim } from '@arpadroid/module';

const external = isSlim() ? ['lists'] : undefined;
const { build } = getBuild('forms', { external });

export default build;
```

The returned `BuildInterface` can also be used for advanced customization:

```javascript
import { getBuild } from '@arpadroid/module';

const { build, appBuild, Plugins } = getBuild('ui');

appBuild.plugins.push(
    Plugins.copy({
        targets: [{ src: 'src/demo.html', dest: 'dist' }]
    })
);

export default build;
```

`getBuild()` supports the `uiComponent` and `library` build types. The `library` preset disables JS, style, i18n, and manifest work and enables declaration generation; `uiComponent` starts from the general Rollup defaults. The project orchestration may still apply the corresponding settings loaded from `src/arpadroid.config.js`.

### 4. Build Sequence

A normal non-slim build runs these stages in order:

1. Resolve and merge project configuration, then remove and recreate `dist`.
2. Run `hooks.onBuildStart`.
3. Link local projects when `--dev` is active.
4. Build configured local Arpadroid dependencies when `buildDeps` is enabled.
5. Bundle discovered styles and deploy final theme CSS.
6. Compile `*.i18n.*.json` files and dependency translations into `src/i18n`.
7. Run the exported Rollup configurations when `buildJS` is enabled.
8. Compile and copy TypeScript declarations when `buildTypes` is enabled.
9. Build and optionally bundle the Custom Elements Manifest when configured.
10. Run deferred operations, start Storybook when requested, and run `hooks.onBuildEnd`.

Watch mode retains Rollup watchers, starts style/type watchers where needed, and refreshes manifests after relevant `.d.ts` or CEM source changes.

<br/>
<div id="buildconfigtype"></div>

## ⚙️ Build Configuration

**Type:** `BuildConfigType`

### Resolution and Precedence

Project build configuration is resolved from the following layers:

1. Built-in defaults and CLI-derived constants.
2. Configuration passed to the `Project` constructor.
3. `configPath` or `src/arpadroid.config.js`.
4. Configuration passed to `Project.build(config)` or internal dependency builds.

`--watch` is reapplied after merging. `--noTypes` independently prevents declaration generation. Other CLI values are seeded into defaults, so do not assume every CLI flag overrides a same-named file setting; the file config and a per-build config can replace it.

### Build Stages

- **`buildJS`** — `boolean` (default: `true`)  
  Run the Rollup configurations exported by `src/rollup.config.mjs`.

- **`buildDeps`** — `boolean` (default: `true`)  
  Build discovered local `@arpadroid/*` dependencies before the root project.

- **`buildStyles`** — `boolean` (default: `true`)  
  Bundle `src/themes` and compile final dependency-composed CSS.

- **`buildI18n`** — `boolean` (default: `true`)  
  Compile project and dependency `*.i18n.*.json` files. Slim dependency builds skip this stage.

- **`buildTypes`** — `boolean` (default: `false`)  
  Compile declarations, aggregate the public type entry, and copy `.tmp/.types` to `dist/@types`.

- **`buildManifest`** — `boolean` (default: `false`)  
  Enable Custom Elements Manifest generation during the normal build.

- **`buildType`** — `'uiComponent' | 'library'`  
  Selects the `getBuild()` Rollup preset. `getBuild()` defaults to `library` when this is omitted.

- **`slim`** — `boolean` (default: `false`)  
  Use slim Rollup plugins and skip dependency builds, composed styles, i18n, and dependency manifest bundling.

- **`requireDeps`** — `boolean` (default: `false`)  
  Keep dependency entry points in a slim build and add the multi-entry plugin when `deps` are present.

### JavaScript and Rollup

- **`deps`** — `string[]` (default: `undefined`)  
  Unscoped Arpadroid package names included as additional Rollup entry points in non-slim builds.

- **`external`** — `string[]` (default: `undefined`)  
  Unscoped Arpadroid package names mapped to `@arpadroid/<name>` Rollup externals.

- **`aliases`** — `string[] | AliasType[]` (default: `undefined`)  
  Bare Arpadroid package aliases or explicit Rollup alias entries. Watch mode also discovers locally linked project aliases.

- **`plugins`** — `Plugin[]` (default: `undefined`)  
  Extra Rollup plugins appended after the built-in JSON, resolution, output, manifest, and watch plugins.

- **`processBuilds`** — `(builds: RollupOptions[]) => void`  
  Mutate the generated non-slim Rollup build array before `getBuild()` returns it.

- **`minify`** — `boolean` (default: CLI `--minify`, otherwise `false`)  
  Enable Terser and gzip output.

- **`watch`** — `boolean` (default: CLI `--watch`, otherwise `false`)  
  Use Rollup watch mode, rebuild changed type files, and update manifests.

- **`watchCallback`** — `(payload: unknown) => void`  
  Receives Rollup watcher events.

- **`verbose`** — `boolean` (default: CLI `--verbose`, otherwise `false`)  
  Forward verbose state to build and Storybook helpers.

### Styles and Assets

- **`style_patterns`** — `string | string[]` (default: CLI `--style-patterns`)  
  Additional paths below `src` searched alongside `src/components/**/*` for theme inputs.

- **`themesPath`** — `string` (default: `<project>/src/themes`)  
  Override the directory scanned for theme folders.

- **`copyTestAssets`** — `boolean` (default: `buildType === 'uiComponent'` when unset)  
  Copy the shared module test assets into `dist` when a Storybook port is configured. Project-local `test/test-assets` are copied independently when present.

### Types

- **`skipTypesBuild`** — `string[]`  
  Dependency project names whose declaration build the parent should skip.

- **`deferTypesBuild`** — `string[]`  
  Dependency project names whose type build is queued for the parent's deferred-operation phase.

- **`skipLibCheck`** — `boolean` (default: `true`)  
  Default TypeScript library-check setting in the resolved build config.

- **`turbo`** — `boolean` (default: `true`)  
  Reserved for the type build fast-path. The current implementation's quick-build shortcut is disabled, so normal declaration compilation is still used.

### Manifest

- **`manifest.mode`** — `standard | storybook | heavy | light` (default: `standard`)  
  Select the manifest transformation preset.

- **`manifest.useTypesChecker`** — `boolean` (default: `true`)  
  Enable type-aware CEM enrichment and metadata checks.

- **`manifest.skipIfExists`** — `boolean` (default: `true`)  
  Reuse an existing root manifest during normal integrated builds unless forced.

- **`manifest.buildDeps`** — `boolean` (default: `true`)  
  Bundle dependency manifests into the root manifest for a non-slim build.

### Storybook and Tests

- **`storybook_port`** — `number` (default: `undefined` in resolved project config)  
  Port used by the Storybook server and browser tests. A numeric `--storybook` value is copied into this setting; Storybook helpers fall back to `6006` when no value is configured.

- **`storybook.stories`** — `string | string[] | Promise source`  
  Story patterns. The default is `src/**/*.stories.{ts,tsx,js,jsx}`.

- **`storybook.managerCache`** — `boolean` (default: `true`)  
  Controls Storybook manager caching and source-restart behavior.

- **`storybook.previewHead` / `storybook.previewBody`** — functions  
  Transform generated Storybook preview HTML with the project instance and preview options.

- **`storybook.preview`** — `Record<string, unknown>`  
  Merged preview configuration for the shared Storybook setup.

- **`jest.testMatch`** — `string | string[] | async source`  
  Jest file discovery patterns. The defaults cover `.test` and `.spec` files in `src` with `.js` or `.mjs` extensions.

- **`jest.environment`** — `'jsdom' | 'node'`  
  Preferred environment when consumed by a custom Jest configuration.

- **`test_browsers`** — `string`  
  Project fallback for the Storybook CI browser list, otherwise `CI_BROWSERS` or Chromium/Firefox/WebKit defaults are used.

### Project and Hooks

- **`configPath`** — `string`  
  Explicit build config module path used before the conventional `src/arpadroid.config.js` path.

- **`path`** — `string`  
  Explicit project directory used when it is not discovered from the current directory or installed package path.

- **`parent`** — `string`  
  Parent project name for nested dependency builds.

- **`isDependency`** — `boolean`  
  Marks a nested build for logging and dependency behavior.

- **`logHeading`** — `boolean` (default: `true`)  
  Show the project build heading.

- **`logo`** — `string`  
  Override the package-name logo passed to the logger.

- **`hooks.onBuildStart`** — `(project, config) => boolean | void | Promise`  
  Runs after initialization and before dependencies or assets are built.

- **`hooks.onBuildEnd`** — `(project, config) => boolean | void | Promise`  
  Runs after output, types, manifests, deferred work, and Storybook startup.

- **`hooks.test`** — `(project, payload) => boolean | void | Promise`  
  Runs from the project test orchestrator with `testConfig` and test-discovery payloads.

### Reserved or Internal Fields

The public type also contains `file`, `hasPlugin`, and `themes`. The current build pipeline does not consume these fields; customize Rollup `output`, plugins, or `themesPath` instead. `isDependency`, `parent`, `deferTypesBuild`, and `skipTypesBuild` are primarily internal orchestration fields.

<br/>

<div id="buildinterface"></div>

## 📤 Build Interface

**Type:** `BuildInterface`

`getBuild(projectName, config)` returns the generated Rollup surface plus the resolved Rollup-time project state:

- **`build`** — `RollupOptions[]`  
  Rollup configurations ready to export from `src/rollup.config.mjs`. `appBuild` is the only default entry; `processBuilds` can add or mutate entries for non-slim builds.

- **`appBuild`** — `RollupOptions`  
  Main application bundle configuration with the current input, output, external list, plugins, and tree-shaking settings.

- **`typesBuild`** — `RollupOptions`  
  Standalone declaration output configuration. It is returned separately and is not appended to `build`; normal declaration generation is handled by `Project.buildTypes()`.

- **`project`** — `Project`  
  The project instance registered in the shared project store.

- **`buildConfig`** — `BuildConfigType`  
  Rollup-time config merged from environment-derived defaults, the selected build preset, and the config passed to `getBuild()`.

- **`plugins`** — `InputPluginOption`  
  The plugin list attached to `appBuild`.

- **`output`** — `OutputOptions | OutputOptions[]`  
  The default `appBuild` ESM output. It uses one file by default and switches to directory/multi-entry output when multiple inputs are present.

- **`constants`** — `{ SLIM, MINIFY, STORYBOOK }`  
  Process-level build constants captured when the project was initialized.

- **`Plugins`** — object  
  Reusable Rollup helpers: `gzipPlugin`, `dts`, `multiEntry`, `json`, `nodeResolve`, `peerDepsExternal`, `alias`, `terser`, `copy`, and `debugPlugin`.

### Default JavaScript Build

The generated JavaScript input is `src/index.js`. Without `slim`, configured `deps` can add dependency `src/index.js` or `dist/arpadroid-<name>.js` entry points to a multi-entry build. The output is `dist/arpadroid-<project>.js` in ESM format.

Fat builds use aliases, browser node resolution, optional Terser, multi-entry support, i18n/test-asset copying, browser refresh, watch dependency handling, manifest watch files, gzip, and custom plugins. Slim builds use peer-dependency externalization, aliases, browser node resolution, and optionally multi-entry when `requireDeps` is enabled.
