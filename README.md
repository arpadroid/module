# README - **_`@arpadroid/module`_**

![version](https://img.shields.io/badge/version-1.1.1-lightblue)
![node version](https://img.shields.io/badge/node-%3E%3D22.22.0-lightyellow)
![npm version](https://img.shields.io/badge/npm-%3E%3D10.9.3-pink)

>**_Links:_** 📖 [Build System](docs/BUILD.md) / [CLI](docs/CLI.md) / [API](docs/API.md) | 📝 [Changelog](CHANGELOG.md) | 🤝 [Contributing](#contributing)

> A comprehensive build system and development toolkit for JavaScript/TypeScript projects in the Arpadroid ecosystem. This module provides unified configuration and tooling for Rollup, Storybook, TypeScript, Jest, ESLint, and more.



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

```
my-project
|
├── 📦 package.json
├── 🔷 tsconfig.json             # TypeScript config (opt)
│
└── 🗂️ src
    │
    ├── 🚀 index.js              # Main entry point
    ├── 🔷 types.d.ts            # TypeScript definitions (opt)
    ├── ⚙️ arpadroid.config.js   # Build config
    ├── 🌀 rollup.config.mjs     # Custom Rollup config (opt)
    |
    ├── 🌐 i18n (opt)
    │   ├── en.json
    │   └── es.json
    |
    ├── 🧩 components (opt)
    |    |
    │    └── 🧩 myComponent
    |         │
    │         ├── myComponent.js
    │         ├── myComponent.stories.js
    │         │
    |         ├── 🌐 i18n
    │         │   ├── myComponent.i18n.en.json
    │         │   └── myComponent.i18n.es.json
    │         │
    │         └── 🎨 styles
    │             ├── myComponent.default.css
    │             ├── myComponent.dark.css
    │             └── myComponent.my-custom-theme.scss
    |
    └── 🎨 themes (opt)
        │
        ├── 🧰 common
        │    ├── ⚙️ common.config.js (required)
        │    ├── _reset.css
        │    ├── variables/...
        │    └── mixins/...
        │
        ├── 🌞 default
        │    ├── ⚙️ default.config.js (required)
        │    ├── default.css
        │    └── styles/...
        │
        ├── 🌙 dark/...
        ├── 📱 mobile/...
        └── ✨ my-custom-theme/...


```

### 2. Add Scripts to package.json

```json
{
    "name": "@arpadroid/my-project",
    "main": "dist/arpadroid-my-project.js",
    "scripts": {
        "build": "arpadroid-build --minify",
        "dev": "arpadroid-build --storybook --watch",
        "lint": "arpadroid-lint src",
        "test": "arpadroid-test --jest --storybook"
    }
}
```

See [`> CLI Reference`](docs/CLI.md) to learn how to configure the build via CLI flags.

Build and test commands automatically link sibling `@arpadroid` projects and their local dependencies,
replacing installed copies with workspace symlinks. Projects outside an Arpadroid workspace are unchanged.

### 3. Create a Config File

For project-specific defaults, create `src/arpadroid.config.js`:

```javascript
export default {
    buildType: 'uiComponent',
    buildStyles: true,
    buildTypes: true,
    buildI18n: true,
    buildDeps: true,
    minify: false
};
```

See [`> Build Reference`](docs/BUILD.md#buildconfigtype) for all configuration options.

Then your scripts become even simpler:

```json
"scripts": {
    "build": "arpadroid-build",
    "dev": "arpadroid-build --watch",
    "lint": "arpadroid-lint src",
    "test": "arpadroid-test"
}
```

### 4. Build Your Project

```bash
npm run build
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

| Import | Purpose |
| --- | --- |
| `@arpadroid/module` | `Project`, build helpers, and the package root API |
| `@arpadroid/module/arpadroid.config` | Default project build configuration |
| `@arpadroid/module/types` | Public build configuration and utility types |
| `@arpadroid/module/storybook/helper` | Storybook test parameters and helper types |
| `@arpadroid/module/storybook/main` | Shared Storybook Vite main configuration |
| `@arpadroid/module/storybook/preview` | Shared Web Components preview configuration |
| `@arpadroid/module/storybook/addons` | Arpadroid Storybook addon helpers |
| `@arpadroid/module/storybook/middleware` | Storybook middleware configuration |
| `@arpadroid/module/storybook/manager` | Storybook manager configuration |
| `@arpadroid/module/storybook/decorators` | Shared preview decorators |
| `@arpadroid/module/storybook/usage` | Storybook usage addon component |
| `@arpadroid/module/storybook/usageWrapper` | Usage addon wrapper component |
| `@arpadroid/module/vitest/config` | Browser and Storybook Vitest configuration |
| `@arpadroid/module/jest/config` | Shared Jest configuration |
| `@arpadroid/module/jest/config/node` | Jest Node environment configuration |
| `@arpadroid/module/jest/config/jsdom` | Jest jsdom environment configuration |
| `@arpadroid/module/jest/setup` | Jest setup module |
| `@arpadroid/module/tsconfig` | Shared TypeScript configuration |
| `@arpadroid/module/eslint/config` | Shared ESLint configuration |

## ⌨️ CLI Commands

| Command | Purpose |
| --- | --- |
| `arpadroid-build` | Build JavaScript, styles, i18n, declarations, and dependencies |
| `arpadroid-test` | Run Jest, Storybook, Vitest, and Playwright tests |
| `arpadroid-clean` | Remove generated files and reinstall the project |
| `arpadroid-clean-projects` | Clean the project and its local Arpadroid dependencies |
| `arpadroid-install-projects` | Install the project and its local Arpadroid dependencies |
| `arpadroid-update-projects` | Update local Arpadroid dependency projects |
| `arpadroid-check-types` | Run the TypeScript type gate |
| `arpadroid-lint` | Run the shared ESLint configuration |
| `arpadroid-initialize` | Initialize Arpadroid project configuration |
| `arpadroid-manifest` | Build a Custom Elements Manifest |
| `arpadroid-link-projects` | Link sibling Arpadroid workspace projects |
| `arpadroid-prepublish` | Run the clean, install, build, quality, and test release checks |

Common build flags include `--minify`, `--watch`, `--storybook`, `--slim`, `--noTypes`, `--style-patterns`, and `--deps`. Common test flags include `--jest`, `--storybook`, `--ci`, `--watch`, `--query`, `--browsers`, and `--port`. The workspace clean, install, and update commands also support `--dry-run` to preview their project list. See [CLI Reference](docs/CLI.md).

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

- **Rollup** - JavaScript bundling, plugins, external dependencies, gzip output, and tree-shaking
- **TypeScript** - Declaration compilation and shared project configuration
- **Babel** - Jest and JavaScript transpilation support
- **CSS/SCSS tooling** - Theme bundling and asset processing through `@arpadroid/style-bun`
- **Storybook** - Vite-based Web Components development and browser testing
- **Vitest and Jest** - Unit and browser test runners
- **Playwright** - Chromium, Firefox, and WebKit browser testing
- **ESLint and Stylelint** - Shared lint and style rules
- **Custom Elements Manifest** - Component metadata generation and Storybook arg-type adaptation
- **Yargs** - CLI option parsing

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
