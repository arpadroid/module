# README **_`@arpadroid/module`_**

![version](https://img.shields.io/badge/version-1.1.3-lightblue)
![node version](https://img.shields.io/badge/node-%3E%3D22.22.0-lightyellow)
![npm version](https://img.shields.io/badge/npm-%3E%3D10.9.3-pink)

> **_Links:_** 🌐 [Repository](https://github.com/arpadroid/module) | 📝 [Changelog](CHANGELOG.md) | 🐛 [Issues](https://github.com/arpadroid/module/issues) | 🤝 [Contributing](#contributing)

> A comprehensive build system and development toolkit for JavaScript/TypeScript projects in the Arpadroid ecosystem. This module provides unified configuration and tooling for Rollup, Storybook, TypeScript, Jest, ESLint, and more.

<details class="toc">
<summary><strong>📑 Table Of Contents</strong></summary>

- [Features](#-features)
- [Installation](#installation)
- [Quick Start](#-quick-start)
- [Configuration](#-configuration)
- [Package Exports](#-package-exports)
- [CLI Commands](#-cli-commands)
- [Advanced Usage](#-advanced-usage)
- [File Outputs](#-file-outputs)
- [Tooling Included](#-tooling-included)
- [Arpadroid Ecosystem](#-arpadroid-ecosystem)
- [Contributing](#contributing)
- [License](#-license)

</details>

## ✨ Features

🏗️ **Unified Build System** - Shared defaults for Rollup, TypeScript, styles, i18n, dependencies, and manifests<br>
📦 **Rollup Integration** - Library and UI-component builds with peer dependency handling, tree-shaking, and optional minification<br>
🧪 **Testing Suite** - Jest, Vitest, Storybook browser tests, and Playwright integration<br>
📚 **Storybook Ready** - Vite-based Web Components configuration, CEM arg-type processing, decorators, and test support<br>
📝 **Quality Tooling** - ESLint, TypeScript, JSDoc, Prettier, Stylelint, and declaration generation<br>
🎨 **Style Bundling** - CSS/SCSS theme and asset bundling through `@arpadroid/style-bun`<br>
🌍 **i18n Support** - Internationalization asset compilation and distribution<br>
🧩 **Custom Elements** - Custom Elements Manifest generation and Storybook control adaptation

<div id="installation"></div>

## 📦 Installation

```bash
npm install @arpadroid/module
```

Node.js 22.22.0 or newer and npm 10.9.3 or newer are required.

## 🚀 Quick Start

### 1. Create Project Structure

This is a representative `uiComponent` package layout. Library packages can omit the component, theme, and asset folders, but the default JavaScript entry remains `src/index.js` unless a custom Rollup configuration overrides it.

```text
my-project/
├── 📦 package.json                      # Required package metadata and npm scripts
├── 🔷 tsconfig.json                     # Optional; used for type checking and declarations
├── 📚 .storybook/                       # Optional project-specific Storybook overrides
├── 🧪 test/
│   └── 📁 test-assets/                  # Optional assets copied for Storybook tests
└── 🗂️ src/
    ├── 🚀 index.js                      # Required default Rollup entry
    ├── ⚙️ arpadroid.config.js           # Recommended build and test defaults
    ├── 🌀 rollup.config.mjs              # Optional advanced Rollup overrides
    ├── 🔷 types.d.ts                     # Optional root declaration exports
    ├── 🧩 components/
    │   └── 🧩 myComponent/
    │       ├── myComponent.js           # Component implementation
    │       ├── myComponent.types.d.ts   # Optional public types or JSDoc supplements
    │       ├── myComponent.test.js      # Optional Jest test
    │       ├── myComponent.stories.js   # Optional Storybook stories
    │       ├── 🎨 myComponent.default.css  # Optional styles matched by theme patterns
    │       ├── 🎨 myComponent.dark.css     # Optional theme-specific styles
    │       └── 🌐 i18n/
    │           ├── myComponent.i18n.en.json
    │           └── myComponent.i18n.es.json
    ├── 🎨 themes/                         # Optional; discovered when buildStyles is enabled
    │   ├── 🌞 default/
    │   │   ├── ⚙️ default.config.js      # Required to discover this theme
    │   │   ├── 🎨 main.css               # Example included stylesheet
    │   │   └── variables/
    │   ├── 🌙 dark/
    │   │   ├── ⚙️ dark.config.js
    │   │   └── 🎨 dark.css
    │   └── 📱 mobile/...
    └── 🌐 i18n/                          # Generated aggregate locale output
        ├── en.json
        └── es.json
```

The bundler discovers stories with `src/**/*.stories.{js,jsx,ts,tsx}` and Jest tests with `src/**/*.test.js`, `src/**/*.spec.js`, or their `.mjs` equivalents. Component styles are discovered through `src/components/**/*` plus any configured `style_patterns`. Each theme directory is discovered only when it contains a matching `<theme-name>.config.js` file; that config controls the theme's includes, ordering, and extension.

Localization is compiled from any `src/**/*.i18n.<locale>.json` file and merged into `src/i18n/<locale>.json` under the project namespace. The aggregate files are copied to `dist/i18n` during the build. If declaration generation is enabled, `src/types.d.ts` and `src/**/*.types.d.ts` are collected for the generated type surface.

### 2. Add npm scripts

Add the scripts your project needs. This baseline covers the normal build, development, test, quality, manifest, and release workflows:

```json
{
    "name": "@arpadroid/my-project",
    "main": "dist/arpadroid-my-project.js",
    "type": "module",
    "scripts": {
        "build": "arpadroid-build --minify",
        "dev": "arpadroid-build --watch --storybook",
        "test": "arpadroid-test --jest --storybook",
        "test:jest": "arpadroid-test --jest",
        "test:watch": "arpadroid-test --jest --watch",
        "check:types": "arpadroid-check-types",
        "lint": "arpadroid-lint src",
        "build:manifest": "arpadroid-manifest",
        "clean": "arpadroid-clean",
        "initialize": "arpadroid-initialize",
        "prepublishOnly": "arpadroid-prepublish"
    }
}
```

In an Arpadroid multi-project workspace, also expose the maintenance commands needed for sibling projects:

```json
{
    "scripts": {
        "link:projects": "arpadroid-link-projects",
        "install:projects": "arpadroid-install-projects",
        "clean:projects": "arpadroid-clean-projects",
        "update:projects": "arpadroid-update-projects",
        "version:project": "arpadroid-version",
        "release:projects": "arpadroid-release"
    }
}
```

Builds only link sibling `@arpadroid` projects when `--dev` is passed; use `arpadroid-link-projects` to relink them explicitly. Tests use the project's normal `build` script for their preparatory build. Projects outside an Arpadroid workspace are unchanged. See the [CLI Reference](docs/CLI.md) for supported flags.

### 3. Create a config file

For stable, project-specific defaults, create `src/arpadroid.config.js`:

```javascript
export default {
    buildType: 'uiComponent',
    buildStyles: true,
    buildTypes: true,
    buildI18n: true,
    buildDeps: true,
    minify: true
};
```

Keep operation-specific switches in the npm scripts. For example, use `--watch` and `--storybook` for development, and `--jest` or `--storybook` to select test runners. Some dedicated flags are unconditional: `--noTypes` skips declaration compilation even when `buildTypes: true`, and `--dev` triggers local project linking. Shared build keys such as `minify`, `watch`, and `slim` are initialized from CLI values, but values in `src/arpadroid.config.js` can override them during config merging.

See the [Build Reference](docs/BUILD.md#buildconfigtype) for all configuration options. You do not need a second set of npm scripts after adding the config file; it is a shared defaults file, not a replacement for the commands themselves.

### 4. Build the project

```bash
npm run build
```

To validate a release locally, run the individual quality gates or the publish lifecycle:

```bash
npm run check:types
npm run lint
npm test
npm run prepublishOnly
```

## ⚙️ Configuration

The default build configuration enables JavaScript, styles, i18n, dependency builds, and TypeScript declarations. Common overrides include:

- `buildType`: `'library'` or `'uiComponent'`
- `buildJS`, `buildStyles`, `buildI18n`, `buildTypes`, `buildDeps`: enable or skip build stages
- `minify`, `watch`, `slim`: control output and dependency work
- `style_patterns`: CSS/SCSS file patterns to include
- `deps` or `external`: dependency selection and Rollup externals
- `plugins`, `processBuilds`, `aliases`: add or modify Rollup builds
- `storybook_port` and `storybook`: configure the Storybook server and test configuration

See [Build Configuration](docs/BUILD.md#buildconfigtype) for the full type reference.

### Storybook

Use the exported Vite and Web Components configurations as the defaults:

```javascript
// .storybook/main.tsx
import config from '@arpadroid/module/storybook/main';
export default config;
```

```javascript
// .storybook/preview.tsx
import config from '@arpadroid/module/storybook/preview';
export default config;
```

Vitest browser tests can use:

```javascript
// vitest.config.mjs
import config from '@arpadroid/module/vitest/config';
export default config;
```

Jest Node and jsdom configurations are available at `@arpadroid/module/jest/config/node`, `@arpadroid/module/jest/config/jsdom`, and `@arpadroid/module/jest/config`.

## 📦 Package Exports

| Import                                     | Purpose                                            |
| ------------------------------------------ | -------------------------------------------------- |
| `@arpadroid/module`                        | `Project`, build helpers, and the package root API |
| `@arpadroid/module/arpadroid.config`       | Default project build configuration                |
| `@arpadroid/module/types`                  | Public build configuration and utility types       |
| `@arpadroid/module/storybook/helper`       | Storybook test parameters and helper types         |
| `@arpadroid/module/storybook/main`         | Shared Storybook Vite main configuration           |
| `@arpadroid/module/storybook/preview`      | Shared Web Components preview configuration        |
| `@arpadroid/module/storybook/addons`       | Arpadroid Storybook addon helpers                  |
| `@arpadroid/module/storybook/middleware`   | Storybook middleware configuration                 |
| `@arpadroid/module/storybook/manager`      | Storybook manager configuration                    |
| `@arpadroid/module/storybook/decorators`   | Shared preview decorators                          |
| `@arpadroid/module/storybook/usage`        | Storybook usage addon component                    |
| `@arpadroid/module/storybook/usageWrapper` | Usage addon wrapper component                      |
| `@arpadroid/module/vitest/config`          | Browser and Storybook Vitest configuration         |
| `@arpadroid/module/jest/config`            | Shared Jest configuration                          |
| `@arpadroid/module/jest/config/node`       | Jest Node environment configuration                |
| `@arpadroid/module/jest/config/jsdom`      | Jest jsdom environment configuration               |
| `@arpadroid/module/jest/setup`             | Jest setup module                                  |
| `@arpadroid/module/tsconfig`               | Shared TypeScript configuration                    |
| `@arpadroid/module/eslint/config`          | Shared ESLint configuration                        |

## ⌨️ CLI Commands

| Command                      | Purpose                                                         |
| ---------------------------- | --------------------------------------------------------------- |
| `arpadroid-build`            | Build JavaScript, styles, i18n, declarations, and dependencies  |
| `arpadroid-test`             | Build and run discovered Jest and Storybook/Vitest tests        |
| `arpadroid-clean`            | Remove generated/install state, reinstall, and run an audit fix |
| `arpadroid-clean-projects`   | Run each discovered direct dependency and root project's clean  |
| `arpadroid-install-projects` | Install discovered direct dependencies and the root project     |
| `arpadroid-update-projects`  | Update transitive local Arpadroid dependencies                  |
| `arpadroid-check-types`      | Run `tsc --noEmit` with the project's `tsconfig.json`           |
| `arpadroid-lint`             | Run the shared ESLint configuration over supplied paths         |
| `arpadroid-initialize`       | Clean, reinstall, and build local dependencies and the project  |
| `arpadroid-manifest`         | Build and distribute the Custom Elements Manifest               |
| `arpadroid-link-projects`    | Symlink installed Arpadroid dependencies to local siblings      |
| `arpadroid-prepublish`       | Run the clean, install, build, type, lint, and test lifecycle   |
| `arpadroid-version`          | Version the current package and sync its Arpadroid ranges       |
| `arpadroid-release`          | Coordinate versioning and release validation across siblings    |

Build options consumed by the implementation are `--minify`, `--watch`, `--storybook[=<port>]`, `--slim`, `--noTypes`, `--style-patterns`, `--deps`, `--dev`, `--verbose`, and `--logHeading=false`. Test options are `--jest`, `--storybook[=<port>]`, `--watch`, `--query`, `--coverage`, `--slim`, and `--logHeading=false`; `--name`, `--port`, `--ci`, and `--browsers` are not implemented as project-selection or runner overrides. Workspace clean, install, update, version, and release commands can mutate sibling projects; use their supported `--dry-run` modes before running them. See the [CLI Reference](docs/CLI.md) for complete behavior and destructive-command warnings.

## 🧑‍💻 Advanced Usage

Import the package API for programmatic builds:

```javascript
import { Project, getBuild } from '@arpadroid/module';

const project = new Project('my-project', {
    buildType: 'library',
    buildTypes: true,
    minify: true
});

await project.build();
```

For the complete API, see [API Reference](docs/API.md#project-class).

## 📂 File Outputs

After building, your project will have:

```
dist/
├── arpadroid-my-project.js     # Main bundle
├── arpadroid-my-project.js.gz  # Gzipped bundle
├── @types/                     # TypeScript definitions
├── stats.html                  # Bundle analysis
├── themes/                     # Compiled styles (if any)
└── i18n/                       # Internationalization files
```

## 📚 Tooling Included

The package provides the build and test toolchain used by Arpadroid projects:

- **Rollup** - JavaScript bundling, peer dependency handling, aliases, multi-entry builds, minification, gzip output, and tree-shaking
- **TypeScript** - Declaration compilation, type checking, and shared project configuration
- **Babel** - JavaScript transforms for Jest and supported build workflows
- **CSS and theme tooling** - CSS/SCSS theme bundling and asset processing through `@arpadroid/style-bun`
- **Storybook and Vite** - Web Components development, shared preview configuration, addons, and browser tests
- **React and Lit** - Storybook manager and addon UI support for the Web Components workspace
- **Jest and jsdom** - Node and browser-like unit test environments
- **Vitest** - Storybook and browser test execution
- **Playwright** - Chromium, Firefox, and WebKit browser testing
- **Accessibility testing** - Storybook a11y integration, `axe-core`, and `aria-query`
- **ESLint, Stylelint, and Prettier** - Shared code, style, security, and formatting tooling
- **Custom Elements Manifest** - Component metadata generation and Storybook control adaptation
- **Chokidar and glob** - Watch mode, file discovery, and dependency change handling
- **Yargs** - CLI option parsing for build, test, workspace, and release commands
- **Arpadroid utilities** - Logging, signals, isomorphic helpers, and Node filesystem/server tooling

Many of these packages are runtime dependencies of the build tool package and are not limited to local development.

### Package Format

The package is published as ES modules with TypeScript declarations and `sideEffects: false`. Root and subpath exports are declared in `package.json`; declarations are emitted under `dist/@types` and runtime source remains under `src`.

The install lifecycle is development-aware: source checkouts install Playwright browsers, while consumer installations under `node_modules` skip that setup.

## 🌟 Arpadroid Ecosystem

`@arpadroid/module` is the build foundation for the Arpadroid ecosystem. It supports sibling workspace dependencies by linking local Arpadroid projects during builds and tests while remaining usable in projects outside the workspace.

The package is commonly used alongside `@arpadroid/tools`, `@arpadroid/style-bun`, UI components, forms, lists, navigation, services, i18n, and application packages.

<div id="contributing"></div>

## 🤝 Contributing

This project has specific architectural goals. If you'd like to contribute:

1. **[Open an issue](https://github.com/arpadroid/module/issues/new)** describing your proposal
2. Wait for maintainer feedback before coding
3. PRs without prior discussion may be closed

**[Bug reports](https://github.com/arpadroid/module/issues/new)** are always welcome!

## 📄 License

MIT License - see [LICENSE](LICENSE).
