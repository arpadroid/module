/**
 * @typedef {import('./rollup-builds.types.js').BuildConfigType} BuildConfigType
 * @typedef {import('./rollup-builds.types.js').BuildInterface} BuildInterface
 * @typedef {import('./rollup-builds.types.js').AliasType} AliasType
 * @typedef {import('rollup').RollupOptions} RollupOptions
 * @typedef {import('rollup').Plugin} RollupPlugin
 * @typedef {import('../../project/project.types.js').CompileTypesType} CompileTypesType
 * @typedef {import('../../project/project.types.js').ProjectCliArgsType} ProjectCliArgsType
 */
/* eslint-disable security/detect-non-literal-fs-filename */
import { mergeObjects } from '@arpadroid/tools-iso';
import { logError } from '@arpadroid/logger';

import fs, { existsSync } from 'fs';
import path, { join } from 'path';
import { glob } from 'glob';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
/**
 * Rollup plugins.
 */
import { nodeResolve } from '@rollup/plugin-node-resolve';
import gzipPlugin from 'rollup-plugin-gzip';
import json from '@rollup/plugin-json';
import multiEntry from '@rollup/plugin-multi-entry';
import peerDepsExternal from 'rollup-plugin-peer-deps-external';
import rollupAlias from '@rollup/plugin-alias';
import terser from '@rollup/plugin-terser';

import Project from '../../project/project.mjs';
import { getProjectInstance } from '../../project/projectStore.mjs';
import { sendJsRefresh } from '../../storybook/vite/plugins/refreshPlugin.js';
import { manifestWatchPlugin } from '../../project/helpers/manifest/projectManifest.helper.mjs';
import watchDeps from '../plugins/watchDeps.mjs';

/** @type {ProjectCliArgsType} */
const argv = yargs(hideBin(process.argv)).parseSync() || {};
const cwd = process.cwd();
const DEPS = process.env.deps ?? argv?.deps ?? '';
const PROD = Boolean(process.env.production);
const SLIM = argv?.slim;
const WATCH = Boolean(!PROD && argv?.watch);

/**
 * Returns whether the build should be slim.
 * @returns {boolean}
 */
export function isSlim() {
    return Boolean((process.env.arpadroid_slim && process.env.arpadroid_slim === 'true') ?? SLIM);
}

/**
 * Returns whether the build should watch for changes.
 * @returns {boolean}
 */
export function shouldWatch() {
    return Boolean(process.env.arpadroid_watch ?? WATCH);
}

/**
 * Preprocesses the dependencies.
 * @param {string | string[]} deps
 * @returns {string[]}
 */
export function preProcessDependencies(deps = DEPS) {
    if (typeof deps === 'string') {
        deps = deps.split(',').map(dep => dep.trim());
    }
    return Array.isArray(deps) ? deps : [];
}

/**
 * Returns the build configuration.
 * @param {BuildConfigType} config
 * @returns {BuildConfigType}
 */
export function getBuildConfig(config = {}) {
    const envConfig = JSON.parse(process.env.ARPADROID_BUILD_CONFIG ?? '{}');
    const defaultConfig = mergeObjects(
        {
            slim: isSlim(),
            production: PROD,
            watch: shouldWatch()
        },
        envConfig
    );
    const rv = mergeObjects(defaultConfig, config);
    if (!rv.slim && DEPS) {
        rv.deps = preProcessDependencies(DEPS);
    }
    return rv;
}

/**
 * Logs the rollup build process.
 * @returns {RollupPlugin}
 */
export function debugPlugin() {
    return {
        name: 'debug',
        resolveId(source) {
            console.log('Resolving:', source);
            return null;
        },
        load(id) {
            console.log('Loading:', id);
            return null;
        }
    };
}

/**
 * Creates a Rollup plugin that emits declarations without requiring the TypeScript 6 compiler API.
 * @param {string} inputFile
 * @returns {RollupPlugin}
 */
export function dts(inputFile = join('.tmp', '.types', 'types.compiled.d.ts')) {
    const declarationFile = path.resolve(inputFile);
    return {
        name: 'typescript7-dts',
        load(id) {
            return id === declarationFile ? 'export {};' : null;
        },
        renderChunk() {
            return { code: fs.readFileSync(declarationFile, 'utf8'), map: null };
        }
    };
}

/**
 * Returns the configuration for the TypeScript declaration build.
 * @returns {RollupOptions}
 */
export function getTypesBuild() {
    const compiledPath = join('.tmp', '.types', 'types.compiled.d.ts');
    const sourcePath = join('src', 'types.d.ts');
    const input = fs.existsSync(compiledPath) ? compiledPath : sourcePath;
    if (!fs.existsSync(input)) {
        return {};
    }
    return {
        input,
        output: { file: join('dist', '@types', 'types.d.ts'), format: 'es' },
        plugins: [dts(input)]
    };
}

/**
 * Returns the rollup input configuration.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {string | string[]}
 */
export function getInput(project, config = {}) {
    const { deps, slim } = config;
    const entry = join('src', 'index.js');
    if (!deps?.length || (slim && !config.requireDeps)) {
        return entry;
    }
    const rv = [entry];
    deps.forEach(async dep => {
        const base = join(project.path || '', 'node_modules', '@arpadroid');
        const distPath = join(base, dep, 'dist', `arpadroid-${dep}.js`);
        const nodePath = join(base, dep, 'src', 'index.js');
        const locations = [nodePath, distPath];
        const location = locations.find(loc => fs.existsSync(loc))?.replace(project.path + path.sep, '');
        if (location) {
            rv.push(location);
        } else {
            logError(`Dependency not found: ${dep}`, { location });
        }
    });
    return rv;
}

/**
 * Returns locally linked Arpadroid packages with source entry points.
 * @param {string} projectPath
 * @returns {string[]}
 */
function getLocalProjects(projectPath) {
    const dependencyPath = path.join(projectPath, 'node_modules', '@arpadroid');
    if (!fs.existsSync(dependencyPath)) return [];
    return fs
        .readdirSync(dependencyPath, { withFileTypes: true })
        .filter(
            entry =>
                entry.isSymbolicLink() &&
                fs.existsSync(path.join(dependencyPath, entry.name, 'src', 'index.js'))
        )
        .map(entry => entry.name);
}

/**
 * Returns the aliases for the project dependencies.
 * Bare `@arpadroid/<dep>` imports are mapped to a dependency entry; sub-paths are left untouched.
 * @param {string} [projectName]
 * @param {(string | AliasType)[]} projects
 * @param {{ watch?: boolean, projectPath?: string }} [options]
 * @returns {RollupPlugin | undefined}
 */
export function getAliases(projectName, projects = [], options = {}) {
    const { watch = false, projectPath = cwd } = options;
    const localProjects = watch ? getLocalProjects(projectPath) : [];
    const projectAlias = {
        find: `@arpadroid/${projectName}`,
        replacement: path.join(projectPath, 'src', 'index.js')
    };
    /** @type {AliasType[]} */
    const aliases = [
        ...(projectName ? [projectAlias] : []),
        ...[...new Set([...projects, ...localProjects])].map(dep => {
            if (typeof dep === 'string') {
                const packagePath = path.join(projectPath, 'node_modules', '@arpadroid', dep);
                const replacement = [
                    path.join(packagePath, 'src', 'index.js'),
                    path.join(packagePath, 'dist', `arpadroid-${dep}.js`)
                ].find(location => fs.existsSync(location));
                return {
                    // eslint-disable-next-line security/detect-non-literal-regexp
                    find: new RegExp(`^@arpadroid/${dep}$`),
                    replacement: replacement || path.join(packagePath, 'src', 'index.js')
                };
            }
            return dep;
        })
    ];
    return aliases?.length ? rollupAlias({ entries: aliases }) : undefined;
}

//////////////////////////////
// #region Plugins
//////////////////////////////

/**
 * Returns the slim build rollup plugins configuration.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {RollupPlugin[]}
 */
export function getSlimPlugins(project, config = {}) {
    const { parent, aliases = [], deps } = config;
    /** @type {(RollupPlugin | undefined)[]} */
    const plugins = [
        peerDepsExternal(),
        getAliases(parent, aliases, { watch: config.watch, projectPath: project.path || cwd }),
        nodeResolve({ browser: true, preferBuiltins: false })
    ];
    if (deps && deps.length > 0 && config.requireDeps) {
        // @ts-ignore - multiEntry does accept options, types may be mismatched
        plugins.push(multiEntry({ entryFileName: `arpadroid-${project.name}.js` }));
    }
    return /** @type {RollupPlugin[]} */ (plugins.filter(Boolean));
}

/**
 * Copies the test assets for storybook builds.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {{src: string, dest: string}[]}
 */
export function getTestAssetsCopyTargets(project, { storybook_port, copyTestAssets } = {}) {
    const projectPath = project.path || cwd;
    const targets = [];
    if (storybook_port && copyTestAssets) {
        targets.push({
            src: path.join(projectPath, 'node_modules', '@arpadroid', 'module', 'test', 'test-assets'),
            dest: path.join(projectPath, 'dist')
        });
    }
    const testAssetsPath = path.join(projectPath, 'test', 'test-assets');
    if (existsSync(testAssetsPath)) {
        targets.push({ src: testAssetsPath, dest: path.join(projectPath, 'dist') });
    }
    return targets;
}
/**
 * Returns a set of files to copy when the build happens.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {{src: string, dest: string}[]}
 */
export function getCopyTargets(project, config = {}) {
    const projectPath = project.path || cwd;
    const targets = [
        { src: path.join(projectPath, 'src', 'i18n'), dest: path.join(projectPath, 'dist') },
        ...getTestAssetsCopyTargets(project, config)
    ];
    return targets;
}

/**
 * Returns a plugin that copies build targets after the bundle is written.
 * @param {import('./rollup-builds.types.js').CopyOptionsType} options
 * @returns {RollupPlugin}
 */
export function copyPlugin({
    copyOnce = false,
    copySync = false,
    flatten = true,
    hook = 'buildEnd',
    targets = [],
    verbose = false
} = {}) {
    let copied = false;
    return {
        name: 'copy',
        async [hook]() {
            if (copyOnce && copied) return;
            for (const target of targets) {
                const sources = Array.isArray(target.src) ? target.src : [target.src];
                const destinations = Array.isArray(target.dest) ? target.dest : [target.dest];
                const matches = await glob(sources, { dot: true, onlyFiles: false });
                for (const source of matches) {
                    for (const destinationRoot of destinations) {
                        const parsedPath = path.parse(path.basename(source));
                        const renamed =
                            typeof target.rename === 'function'
                                ? target.rename(parsedPath.name, parsedPath.ext.replace('.', ''), source)
                                : target.rename || path.basename(source);
                        const relativeDirectory = path.dirname(source).split(path.sep).slice(1).join(path.sep);
                        const destination = path.join(
                            destinationRoot,
                            flatten ? '' : relativeDirectory,
                            renamed
                        );
                        if (target.transform) {
                            const contents = await target.transform(await fs.promises.readFile(source), renamed);
                            await fs.promises.mkdir(path.dirname(destination), { recursive: true });
                            await fs.promises.writeFile(destination, contents);
                        } else if (copySync) {
                            fs.cpSync(source, destination, { force: true, recursive: true });
                        } else {
                            await fs.promises.cp(source, destination, { force: true, recursive: true });
                        }
                        if (verbose) console.log(`copied: ${source} -> ${destination}`);
                    }
                }
            }
            copied = true;
        }
    };
}

/**
 * Returns a plugin that logs the build end status.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {RollupPlugin}
 */
export function buildEndPlugin(project, { storybook_port } = {}) {
    return {
        name: 'close-end',
        writeBundle(_error) {
            if (project.name === 'ui') {
                return;
            }
            sendJsRefresh(project.name, storybook_port);
        }
    };
}

/**
 * Returns the fat build rollup plugins configuration.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {RollupPlugin[]}
 */
export function getFatPlugins(project, config) {
    const { deps = [], aliases = [] } = config;
    /** @type {(RollupPlugin  | any)[]} */
    const plugins = [
        // Must precede nodeResolve, otherwise deps resolve to their dist and get bundled and watched.
        getAliases(project.name, [...new Set([...aliases, ...deps])], {
            watch: config.watch,
            projectPath: project.path || cwd
        }),
        nodeResolve({ browser: true, preferBuiltins: false }),
        config.minify &&
            terser({
                keep_classnames: false
            }),
        // @ts-ignore - multiEntry does accept options, types may be mismatched
        deps.length > 0 && multiEntry({ entryFileName: `arpadroid-${project.name}.js` }),
        copyPlugin({
            targets: getCopyTargets(project, config)
        }),
        buildEndPlugin(project, config)
    ];
    return plugins.filter(Boolean);
}

/**
 * Returns the rollup plugins configuration.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {RollupPlugin[]}
 */
export function getPlugins(project, config) {
    const { slim, plugins = [] } = config;
    const buildPlugins = [
        json(),
        ...(slim ? getSlimPlugins(project, config) : getFatPlugins(project, config)),
        config.minify && gzipPlugin(),
        manifestWatchPlugin(project),
        ...(config.watch ? [watchDeps(project)] : []),
        ...plugins
    ];
    return /** @type {RollupPlugin[]} */ (buildPlugins.filter(Boolean));
}

// #endregion Plugins

/**
 * Returns the rollup output configuration.
 * @param {Project} project
 * @param {string | string[]} input
 * @returns {import('rollup').OutputOptions}
 */
export function getOutput(project, input) {
    const distDir = project.path ? path.join(project.path, 'dist') : 'dist';
    if (Array.isArray(input) && input.length > 1) {
        return {
            dir: distDir,
            format: 'esm',
            entryFileNames: `arpadroid-${project.name}.js`
        };
    }
    return {
        file: path.join(distDir, `arpadroid-${project.name}.js`),
        format: 'esm'
    };
}

/**
 * Returns the external dependencies.
 * @param {BuildConfigType} config
 * @returns {string[]}
 */
export function getExternal(config = {}) {
    const external = config?.external;
    if (isSlim()) {
        external?.push('context');
    }
    return (typeof external?.map === 'function' && external?.map(dep => `@arpadroid/${dep}`)) || [];
}

/**
 * Returns the default build configuration.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @returns {import('rollup').RollupOptions}
 */
export function getBuildDefaults(project, config) {
    const input = getInput(project, config);
    const output = getOutput(project, input);
    return {
        input,
        plugins: getPlugins(project, config),
        external: getExternal(config),
        output,
        treeshake: true,
        watch: {
            buildDelay: 100,
            chokidar: {
                followSymlinks: true
            }
        }
    };
}

/**
 * Rollup builds.
 * The different builds that can be created for different applications.
 * @type {Record<string, import('./rollup-builds.types.js').BuildType>}
 */
const rollupBuilds = {
    uiComponent: {
        config: {},
        rollup: (project, config = {}) => ({ ...getBuildDefaults(project, config) })
    },
    library: {
        config: {
            buildStyles: false,
            buildManifest: false,
            buildI18n: false,
            buildTypes: true,
            buildJS: false
        },
        rollup: (project, config = {}) => ({ ...getBuildDefaults(project, config) })
    }
};

/**
 * Returns the build configuration for the specified project and build.
 * @param {string} projectName
 * @param {BuildConfigType} config
 * @returns {BuildInterface }
 */
export function getBuild(projectName, config = {}) {
    const { buildType = 'library' } = config;
    const buildTypeConfig = rollupBuilds[buildType];
    if (typeof buildTypeConfig?.rollup !== 'function') {
        logError(`Invalid build name: ${buildType}`);
        return {};
    }
    const buildConfig = getBuildConfig(mergeObjects(buildTypeConfig.config || {}, config));
    const project = getProjectInstance(projectName, buildConfig);
    const appBuild = buildTypeConfig.rollup(project, buildConfig);
    const typesBuild = getTypesBuild();
    const build = [appBuild].filter(Boolean);
    if (!isSlim() && typeof buildConfig.processBuilds === 'function') {
        buildConfig.processBuilds(build);
    }

    return {
        build,
        appBuild,
        typesBuild,
        project,
        buildConfig,
        plugins: appBuild.plugins,
        output: appBuild.output,
        constants: project.getBuildConstants(),
        Plugins: {
            gzipPlugin,
            dts,
            multiEntry,
            json,
            nodeResolve,
            peerDepsExternal,
            alias: rollupAlias,
            debugPlugin,
            terser,
            copy: copyPlugin
        }
    };
}

export default rollupBuilds;
