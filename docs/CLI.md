<link rel="stylesheet" href="../docs-styles.css">

# ⬛ CLI Reference - **_`@arpadroid/module`_**

> Command-line interface for build, test, workspace, and release workflows.

Run project commands from the root of the package that owns the relevant `package.json`, `src/arpadroid.config.js`, and source tree. The project name is read from `package.json`; `--name` is not a supported override.

<details class="toc">
<summary><strong>📑 Table Of Contents</strong></summary>

- [Build](#-arpadroid-build)
- [Test](#-arpadroid-test)
- [Manifest](#-arpadroid-manifest)
- [Check Types](#-arpadroid-check-types)
- [Lint](#-arpadroid-lint)
- [Clean](#-arpadroid-clean)
- [Initialize](#-arpadroid-initialize)
- [Link Projects](#-arpadroid-link-projects)
- [Clean Projects](#-arpadroid-clean-projects)
- [Install Projects](#-arpadroid-install-projects)
- [Update Projects](#-arpadroid-update-projects)
- [Prepublish](#-arpadroid-prepublish)
- [Version](#-arpadroid-version)
- [Release](#-arpadroid-release)

</details>

## 📦 `$ arpadroid-build`

**Build JavaScript, themes, translations, declarations, and enabled Custom Elements Manifests.** The build also processes configured dependencies unless `--slim` is used.

### Usage

```bash
arpadroid-build [options]
```

### Options

- **`--minify`** — `boolean` (default: `false`)  
  Minify JavaScript and enable gzip output.

- **`--watch`** — `boolean` (default: `false`)  
  Keep Rollup and related generated assets in watch mode.

- **`--storybook=<port>`** — `number` (default: project config or `6006`)  
  Start Storybook after the build. Use an explicit port when the project does not configure `storybook_port`.

- **`--slim`** — `boolean` (default: `false`)  
  Skip dependency builds and dependency bundling.

- **`--noTypes`** — `boolean` (default: `false`)  
  Skip declaration compilation. The spelling and capitalization are significant; `--no-types` is not equivalent.

- **`--style-patterns=<pattern,...>`** — `string | string[]` (default: config)  
  Add source paths used by the style bundler. Values are resolved below `src/`.

- **`--deps=<name,...>`** — `string` (default: config)  
  Select Arpadroid dependencies to bundle.

- **`--dev`** — `boolean` (default: `false`)  
  Link sibling Arpadroid projects before a non-slim build.

- **`--verbose`** — `boolean` (default: `false`)  
  Enable verbose build and Storybook output.

- **`--logHeading=false`** — `boolean string` (default: heading shown)  
  Suppress the Arpadroid heading, useful for nested commands.

There are no registered short aliases for these options. For example, use `--watch`, not `-w`. Most shared build keys are initialized from CLI values and can then be overridden by `src/arpadroid.config.js`; `--noTypes` and `--dev` are handled as direct execution controls.

```bash
arpadroid-build --minify
arpadroid-build --watch --storybook=6007 --dev
arpadroid-build --slim --noTypes
arpadroid-build --deps=tools,ui --style-patterns=components,stories
```

<br/>

## 🧪 `$ arpadroid-test`

**Run available Jest tests, Storybook browser tests, and configured project test hooks.** Unless `--slim` is set, the command first runs `npm run build -- --logHeading=false`.

### Usage

```bash
arpadroid-test [options]
```

### Options

- **`--jest`** — `boolean` (default: `false`)  
  Run discovered Jest tests.

- **`--storybook` / `--storybook=<port>`** — `boolean | number` (default: `false`)  
  Run Storybook tests through Vitest. Supply a numeric value to select the Storybook server port.

- **`--watch`** — `boolean` (default: `false`)  
  Run Jest and Storybook/Vitest in watch mode.

- **`--query=<pattern>`** — `string` (default: empty)  
  Filter Jest test names and forward the value as a Storybook/Vitest query.

- **`--coverage`** — `boolean` (default: `false`)  
  Enable Jest coverage.

- **`--slim`** — `boolean` (default: `false`)  
  Skip the preparatory build. It does not disable test runners.

- **`--logHeading=false`** — `boolean string` (default: heading shown)  
  Suppress the project heading.

Storybook browser instances default to `chromium`, `firefox`, and `webkit` in CI configuration. Set `CI_BROWSERS='chromium firefox'` or the project's `test_browsers` config to change that set. The old `--name`, `--port`, and short-alias examples are not effective CLI overrides.

```bash
arpadroid-test --jest
arpadroid-test --storybook=6007
arpadroid-test --jest --storybook --coverage
arpadroid-test --jest --watch --slim
```

<br/>

## 🧩 `$ arpadroid-manifest`

**Generate the package Custom Elements Manifest from JavaScript source and copy the result into `dist`.**

### Usage

```bash
arpadroid-manifest [options]
```

### Options

- **`--mode=<mode>`** — `standard | storybook | heavy | light` (default: `standard`)  
  Select the manifest transformation preset.

- **`--debug`** — `boolean` (default: `false`)  
  Enable analyzer diagnostics.

- **`--minify`** — `boolean` (default: `true`)  
  The standalone command emits a minified manifest by default.

- **`--types-checker`** — `boolean` (default: project config)  
  Enable CEM type analysis. `manifest.useTypesChecker` is the preferred persistent setting.

```bash
arpadroid-manifest
arpadroid-manifest --mode=storybook --debug
```

<br/>

## 🔷 `$ arpadroid-check-types`

**Run `tsc --noEmit --project <project>/tsconfig.json`.** The project must contain a valid `tsconfig.json`.

### Usage

```bash
arpadroid-check-types
```

This command has no command-specific options. The current wrapper reports type-check failures but does not set a nonzero process exit code from the returned `tsc` status; CI or publish workflows should not rely on this command alone until that exit behavior is corrected.

<br/>

## 🧹 `$ arpadroid-lint`

**Run the shared ESLint configuration.** Arguments are forwarded to ESLint, and `.` is linted when no paths are supplied.

### Usage

```bash
arpadroid-lint [eslint-options] [files-or-patterns]
```

```bash
arpadroid-lint src
arpadroid-lint src scripts --fix
```

<br/>

## 🗑️ `$ arpadroid-clean`

**Remove generated and installed state from the current project, then reinstall dependencies.** The reinstall includes peer packages and runs `npm audit fix --include=peer`.

### Usage

```bash
arpadroid-clean
```

Removed paths include `dist`, `node_modules`, `package-lock.json`, `.tmp`, `coverage`, `storybook-static`, and `debug-storybook.log`. This is a destructive reinstall command, not a dry cleanup.

<br/>

## 🏗️ `$ arpadroid-initialize`

**Clean and reinstall every discovered Arpadroid dependency plus the current project, then build the current project.**

### Usage

```bash
arpadroid-initialize
```

This command has no options and can modify several sibling projects and their lockfiles. Use `arpadroid-clean-projects --dry-run` first when you need to inspect the workspace dependency graph.

<br/>

## 🔗 `$ arpadroid-link-projects`

**Replace installed Arpadroid dependency directories or links with symlinks to the corresponding local sibling projects.**

### Usage

```bash
arpadroid-link-projects
```

Only dependencies already present under `node_modules/@arpadroid` are relinked. This command has no options.

<br/>

## 🧹 `$ arpadroid-clean-projects`

**Run the current project's `clean` npm script for each discovered local Arpadroid dependency and then the current project.**

### Usage

```bash
arpadroid-clean-projects [--dry-run]
```

### Options

- **`--dry-run`** — List the selected projects without removing or reinstalling anything.

Because each target runs its own `clean` script, review that script before using this command across a workspace.

<br/>

## 📦 `$ arpadroid-install-projects`

**Run `npm install --include=peer` for each discovered local dependency and then the current project.**

### Usage

```bash
arpadroid-install-projects [--dry-run]
```

### Options

- **`--dry-run`** — List the selected projects without installing anything.

<br/>

## 🔄 `$ arpadroid-update-projects`

**Run `npm update --save` in every transitive local Arpadroid dependency.** The root project is not updated by this command.

### Usage

```bash
arpadroid-update-projects [--dry-run]
```

### Options

- **`--dry-run`** — List the dependency operation without changing package files.

<br/>

## 🚀 `$ arpadroid-prepublish`

**Run the complete local publish gate in order:**

1. `npm run clean`
2. `npm install --dry-run=false`
3. `npm run build`
4. `npm run check:types`
5. `npm run lint`
6. `npm run test`

### Usage

```bash
arpadroid-prepublish
```

The package must define all of these scripts. The command stops at the first failure and has no command-specific options.

<br/>

## 🏷️ `$ arpadroid-version`

**Update `package.json` in the current project, synchronize semver ranges, and update the README version reference.** All `@arpadroid/*` dependency ranges are synchronized, while only the first matching version reference in `README.md` is updated.

### Usage

```bash
arpadroid-version [--version=<x.y.z> | --major | --minor | --patch] [--dry-run]
```

### Options

- **`--version=<x.y.z>`** — `string` (default: calculated)  
  Set an exact plain-semver version.

- **`--major`** — `boolean` (default: `false`)  
  Bump the major version and reset minor and patch.

- **`--minor`** — `boolean` (default: selected when no bump is supplied)  
  Bump minor and reset patch.

- **`--patch`** — `boolean` (default: `false`)  
  Bump patch.

- **`--dry-run`** — `boolean` (default: `false`)  
  Report changes without writing files.

```bash
arpadroid-version --patch
arpadroid-version --version=2.0.0 --dry-run
```

<br/>

## 🚀 `$ arpadroid-release`

**Coordinate version updates, prepublish validation, and optional publishing for sibling Arpadroid projects.** Projects are processed in ecosystem dependency order.

### Usage

```bash
arpadroid-release [options]
```

### Options

- **`--version=<x.y.z>`** — `string` (default: calculated from selected projects)  
  Set one exact version for every selected project.

- **`--major`** — `boolean` (default: `false`)  
  Perform a major bump.

- **`--minor`** — `boolean` (default: selected when no bump is supplied)  
  Perform a minor bump.

- **`--patch`** — `boolean` (default: `false`)  
  Perform a patch bump.

- **`--only=<name,...>`** — `string` (default: all discovered projects)  
  Limit the release to comma-separated unscoped project names.

- **`--from=<name>`** — `string` (default: first project)  
  Start at the named project in dependency order and release it plus all later projects.

- **`--skip-prepublish`** — `boolean` (default: `false`)  
  Skip each project's `npm run prepublishOnly` gate.

- **`--publish`** — `boolean` (default: `false`)  
  Run `npm publish` after validation.

- **`--dry-run`** — `boolean` (default: `false`)  
  Print every operation without updating or publishing.

```bash
arpadroid-release --patch --dry-run
arpadroid-release --only=forms,ui --version=1.2.0
arpadroid-release --from=ui --minor
arpadroid-release --version=2.0.0 --publish
```

`--publish` changes registries and is not implied by a normal release. Review the selected project list with `--dry-run` first.
