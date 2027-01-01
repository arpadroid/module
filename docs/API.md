# 📚 API Reference - **_`@arpadroid/module`_**

> **_Links:_** &nbsp;&nbsp; [🏗️ Root Exports](#root-exports) &nbsp;|&nbsp;
> [📦 Project Class](#project-class) &nbsp;|&nbsp;
> [🚀 Usage](#usage)

> **_Resources:_** &nbsp;&nbsp; 📖 [Build](BUILD.md) / [CLI](CLI.md) &nbsp;|&nbsp; 📝 [Changelog](../CHANGELOG.md) &nbsp;|&nbsp; 🤝 [Contributing](../README.md#contributing)

This reference documents the root package API. It intentionally excludes command implementation classes and low-level Rollup, style, type, manifest, and watcher helpers. Those helpers remain implementation details unless they are re-exported from the package root or documented as a package subpath.

<details class="toc">
<summary><strong>📑 Table Of Contents</strong></summary>

- [Root Exports](#root-exports)
- [Project Class](#project-class)
    - [Constructor](#constructor)
    - [Primary Methods](#primary-methods)
    - [Configuration Methods](#configuration-methods)
    - [Project Metadata](#project-metadata)
    - [Internal Orchestration](#internal-orchestration)
- [Usage](#usage)
    - [Custom Rollup Plugin](#custom-rollup-plugin)
    - [Programmatic Build and Test](#programmatic-build-and-test)
    - [Project and Dependency Discovery](#project-and-dependency-discovery)
    - [Environment-Specific Config](#environment-specific-config)
- [Package Exports](#package-exports)
    - [Runtime](#runtime)
    - [Shared Types and Configuration](#shared-types-and-configuration)

</details>

<div id="root-exports"></div>

## 🏗️ Root Exports

```javascript
import {
    Project,
    PROJECT_STORE,
    getProject,
    getProjectCI,
    getProjectInstance,
    getProjectName,
    shouldLogHeading,
    getBuild,
    isSlim,
    getDependencies,
    getAllDependencies,
    hasStyles
} from '@arpadroid/module';
```

The package does not provide a root default export. Use named imports. `ProjectTest` is an internal test orchestrator and is not exported from `@arpadroid/module`.

- **`Project`** - Project lifecycle, configuration, build, test, install, and cleanup orchestration.
- **`getBuild(projectName, config?)`** - Generates the Rollup `BuildInterface` used by `src/rollup.config.mjs`.
- **`isSlim()`** - Reports whether the current process is running a slim/dependency build.
- **`getProjectName()`** - Reads the current package name from `package.json` and strips the `@arpadroid/` scope.
- **`shouldLogHeading()`** - Resolves the CLI `--logHeading` control used by build/test entry points.
- **`getProject(name?, config?, options?)`** - Returns or creates a shared `Project` instance.
- **`getProjectCI(options?)`** - Returns the current project with creation and error handling enabled.
- **`getProjectInstance(name, config?, options?)`** - Creates and returns a typed project instance.
- **`PROJECT_STORE`** - Shared registry of project instances.
- **`getDependencies(project, sortOrOptions?, options?)`** - Resolves direct Arpadroid dependencies.
- **`getAllDependencies(project, options?)`** - Recursively resolves transitive Arpadroid dependencies.
- **`hasStyles(project)`** - Returns whether a project has themes and style building is not disabled.

<br/>

<div id="project-class"></div>

## 📦 Project Class

`Project` is the primary public class. It resolves a local or installed package, loads `package.json`, combines build configuration, and orchestrates dependencies, assets, Rollup, declarations, manifests, tests, and cleanup.

### 🏗️ Constructor

```typescript
new Project(name: string, config?: BuildConfigType)
```

- **`name`** — `string`  
  Unscoped project name, such as `ui`, `forms`, or `tools`.

- **`config`** — `BuildConfigType` (default: `{}`)  
  Initial constructor configuration. It is resolved with file config and per-build config during `getBuildConfig()` and `build()`.

The constructor starts asynchronous package initialization and stores the result in `project.promise`. Public methods that need initialization await it internally, but direct callers may use `await project.promise` before reading `pkg`, `scripts`, or `valid`.

```javascript
import { Project } from '@arpadroid/module';

const project = new Project('ui', { path: '/workspace/ui' });
await project.promise;
await project.build({ minify: true });
```

### 🛠️ Primary Methods

- **`build(config?: BuildConfigType): Promise<boolean>`**  
  Runs the complete build lifecycle: configuration, dependency builds, styles, i18n, Rollup, declarations, manifests, deferred work, Storybook startup, and build hooks.

- **`test(config?: ProjectTestConfigType): Promise<boolean | ProjectTestResponseType>`**  
  Runs the internal test orchestrator. The actual response depends on enabled Jest, Storybook, and project test hooks.

- **`clean(options?: { reInstall?: boolean; reBuild?: boolean }): Promise<boolean>`**  
  Removes generated/install state. Reinstallation defaults to `true`; set `reInstall: false` for cleanup only and `reBuild: true` to rebuild afterward.

- **`install(): SpawnSyncReturns`**  
  Runs the synchronous project install command (`npm install --include=peer` followed by `npm audit fix --include=peer`).

- **`close(): Promise<void>`**  
  Closes type, Rollup, and registered watcher resources.

- **`validate(): true | string`**  
  Validates that the resolved project path exists. Returns an error string for an invalid project.

### ⚙️ Configuration Methods

- **`getConfig(): Promise<BuildConfigType>`**  
  Waits for package initialization and returns the effective build configuration.

- **`getBuildConfig(config?: BuildConfigType, useCache?: boolean): Promise<BuildConfigType>`**  
  Resolves constructor, file, per-build, and CLI-derived configuration. Use `useCache: false` during a fresh build.

- **`getDefaultConfig(): BuildConfigType`**  
  Returns the constructor-level defaults (`logHeading: true`). Build-stage defaults are merged later by the build helpers.

- **`setConfig(config: BuildConfigType): void`**  
  Replaces constructor config merged over `getDefaultConfig()`. Call `getBuildConfig()` afterward to resolve the complete effective configuration.

- **`getBuildConstants(): { SLIM?: boolean; MINIFY?: boolean; STORYBOOK?: number }`**  
  Returns process-level values captured when the module's build helpers were loaded.

- **`getBuildSeconds(): string | false | 0 | undefined`**  
  Returns the elapsed build time as a two-decimal string when start and end timestamps exist.

### 📁 Project Metadata

- **`getPath(config?: BuildConfigType, name?: string): string | undefined`**  
  Resolves the project directory from an existing path, explicit config, the current directory, or `node_modules/@arpadroid`.

- **`getScripts(): Record<string, string | undefined>`**  
  Returns the package's npm scripts.

- **`getModulePath(): string`**  
  Returns the installed `@arpadroid/module` source root used for shared configs and binaries.

- **`getDependencies(sortOrder?: string[]): DependencyPointerType[]`**  
  Returns direct Arpadroid dependency descriptors sorted by the configured dependency order.

- **`getParentProject(): Promise<Project | null>`**  
  Returns the registered parent project for a nested dependency build.

- **`getParentConfig(): Promise<BuildConfigType | undefined>`**  
  Returns the parent project's effective config when one exists.

- **`getParentConfigValue(key: keyof BuildConfigType): Promise<unknown>`**  
  Reads one config value from the parent project.

- **`getInstallCmd(): string`**  
  Returns the shell command used by `install()`.

- **`getUpdateCmd(): string`**  
  Returns the package update command used by workspace scripts.

### Internal Orchestration

The class also contains methods for Rollup config loading, path preprocessing, watcher events, dependency builds, i18n, deferred operations, and build logging. They are public JavaScript methods but are implementation-facing; they are intentionally not itemized here to avoid treating internals as a stable consumer contract. Use `build()`, `test()`, `getBuild()`, exported dependency helpers, or a project hook instead.
<br/>

<br/>

<div id="usage"></div>

## 🚀 Usage

### Custom Rollup Plugin

Export the `build` array from the generated `BuildInterface`; do not export the entire interface as a Rollup config.

```javascript
// src/rollup.config.mjs
import { getBuild } from '@arpadroid/module';

function replaceMarker() {
    return {
        name: 'replace-marker',
        transform(code) {
            return code.replaceAll('__BUILD_MARKER__', 'production');
        }
    };
}

const { build } = getBuild('my-project', {
    buildType: 'uiComponent',
    plugins: [replaceMarker()],
    minify: true
});

export default build;
```

### Programmatic Build and Test

```javascript
import { Project } from '@arpadroid/module';

const project = new Project('ui');
await project.promise;

await project.build({ minify: true });
const result = await project.test({
    jest: true,
    storybook: true,
    slim: true
});

if (result && result.success === false) {
    process.exitCode = 1;
}
```

`Project.test()` uses an internal orchestrator, but callers should pass `ProjectTestConfigType` and invoke it through `Project.test()`.

### Project and Dependency Discovery

```javascript
import { getProject, getDependencies, getAllDependencies, hasStyles } from '@arpadroid/module';

const project = getProject();
if (!project) throw new Error('No current Arpadroid project');

await project.promise;
const direct = getDependencies(project);
const transitive = await getAllDependencies(project, { maxDepth: 10 });
const buildsStyles = hasStyles(project);

console.log({ direct, transitive, buildsStyles });
```

`getDependencies()` returns `DependencyPointerType` objects containing `name` and `path`, plus a `project` field after recursive resolution. It does not return package-name strings.

### Environment-Specific Config

```javascript
// src/arpadroid.config.js
const isProduction = process.env.NODE_ENV === 'production';

export default {
    buildStyles: true,
    buildTypes: isProduction,
    buildI18n: isProduction,
    buildDeps: isProduction,
    minify: isProduction
};
```

<br/>

## 📦 Package Exports

### Runtime

| Import                                     | Purpose                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `@arpadroid/module`                        | `Project`, project-store helpers, `getBuild`, `isSlim`, dependency helpers, and `hasStyles` |
| `@arpadroid/module/arpadroid.config`       | Default build configuration                                                                 |
| `@arpadroid/module/storybook/helper`       | Storybook helper functions and types                                                        |
| `@arpadroid/module/storybook/main`         | Shared Storybook main configuration                                                         |
| `@arpadroid/module/storybook/preview`      | Shared Storybook preview configuration                                                      |
| `@arpadroid/module/storybook/addons`       | Addon entry point                                                                           |
| `@arpadroid/module/storybook/middleware`   | Storybook middleware preset                                                                 |
| `@arpadroid/module/storybook/manager`      | Storybook manager preset                                                                    |
| `@arpadroid/module/storybook/decorators`   | Preview decorators                                                                          |
| `@arpadroid/module/storybook/usage`        | Usage addon component                                                                       |
| `@arpadroid/module/storybook/usageWrapper` | Usage addon wrapper                                                                         |
| `@arpadroid/module/vitest/config`          | Shared Vitest browser/Storybook configuration                                               |
| `@arpadroid/module/jest/config`            | Shared Jest configuration                                                                   |
| `@arpadroid/module/jest/config/node`       | Node Jest environment                                                                       |
| `@arpadroid/module/jest/config/jsdom`      | jsdom Jest environment                                                                      |
| `@arpadroid/module/jest/setup`             | Shared Jest setup module                                                                    |

### Shared Types and Configuration

```typescript
import type {
    BuildConfigType,
    BuildInterface,
    ProjectTestConfigType,
    ProjectTestResponseType,
    DependencyPointerType
} from '@arpadroid/module/types';
```

The package also exports `@arpadroid/module/tsconfig` for TypeScript configuration and `@arpadroid/module/eslint/config` for the shared ESLint configuration.
