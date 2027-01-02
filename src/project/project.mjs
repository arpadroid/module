/* eslint-disable security/detect-non-literal-fs-filename */
/**
 * @typedef {import('vitest/config').TestUserConfig['browser']} BrowserConfigOptions
 * @typedef {import('../rollup/builds/rollup-builds.types.js').BuildConfigType} BuildConfigType
 * @typedef {import('rollup').RollupOptions} RollupOptions
 * @typedef {import('rollup').InputOption} InputOption
 * @typedef {import('./project.types.js').CompileTypesType} CompileTypesType
 * @typedef {import('./project.types.js').ProjectCliArgsType} ProjectCliArgsType
 * @typedef {import('./helpers/i18n/projectI18n.types.js').I18nFilePayloadType} I18nFilePayloadType
 */
import { fileURLToPath } from 'url';

import path, { basename, resolve } from 'path';
import fs, { existsSync, rmSync, mkdirSync, realpathSync } from 'fs';
import { spawnSync } from 'child_process';
import { rollup, watch as rollupWatch } from 'rollup';
import { log, logStyle, jsStamp, fileSizeLog } from '@arpadroid/logger';

import { DEPENDENCY_SORT, WATCH, MINIFY, SLIM, STORYBOOK } from './helpers/build/projectBuild.helper.mjs';
import { IS_DEV } from './helpers/build/projectBuild.helper.mjs';
import { buildDependencies, getPackageJson, getDependencies } from './helpers/build/projectBuild.helper.mjs';
import { getBuildConfig, cleanupFiles, runHook } from './helpers/build/projectBuild.helper.mjs';

import { closeStorybook, runStorybook } from './helpers/storybook/projectStorybook.helper.js';
import { buildTypes } from './helpers/types/projectTypes.helper.mjs';
import { buildCustomElementsManifest, updateManifest } from './helpers/manifest/projectManifest.helper.mjs';
import { bundleStyles, compileStyles } from './helpers/styles/projectStyles.helper.js';

import ProjectTest from '../projectTest/projectTest.mjs';
import PROJECT_STORE from './projectStore.mjs';
import { bind } from '@arpadroid/tools-iso';
import { compileI18n } from './helpers/i18n/projectI18n.helper.js';
import { linkProjects } from './helpers/linkProjects.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const cwd = process.cwd();

class Project {
    ////////////////////////////////
    // #region Initialization
    ////////////////////////////////
    /** @type {void |undefined | ((value?: unknown) => void)} */
    buildLogResolve;

    /**
     * Initializes a new project instance.
     * @param {string} name
     * @param {BuildConfigType} config
     */
    constructor(name, config = {}) {
        this.name = name;
        PROJECT_STORE[name] = this;
        /** @type {Record<string, unknown>} */
        this.pkg = {};
        /** @type {import('rollup').RollupWatcher[]} */
        this.watchers = [];
        /** @type {Project[]} */
        this.dependencyProjects = [];
        /** @type {import('rollup').RollupWatcher | undefined} */
        this.watcher = undefined;
        /** @type {import('child_process').ChildProcess | undefined} */
        this.typesWatcher = undefined;
        /** @type {import('chokidar').FSWatcher | undefined} */
        this.storybookSourceWatcher = undefined;
        /** @type {ReturnType<typeof setTimeout> | undefined} */
        this.storybookDebounceTimer = undefined;
        /** @type {I18nFilePayloadType[]} */
        this.i18nFiles = [];
        /** @type {{name: string, description: string, operation: () => Promise<unknown>}[]} */
        this.deferredOperations = [];

        this.setConfig(config);
        const projectPath = this.getPath();
        this.path = projectPath ? realpathSync(projectPath) : projectPath;
        this.promise = this.initialize();
    }

    async initialize() {
        bind(this, 'handleCloseSignal');
        if (!this.config?.isDependency && !process.env.ARPADROID_STORYBOOK_CHILD) {
            process.on('SIGINT', this.handleCloseSignal);
            process.on('SIGTERM', this.handleCloseSignal);
        }
        const promises = [this.initializePackageJson()];
        return Promise.all(promises);
    }

    initializePackageJson() {
        return getPackageJson(this.path).then(response => {
            this.pkg = response || {};
            this.scripts = this.pkg?.scripts ?? {};
            const result = this.validate();
            this.valid = result === true;
            if (!this.valid) {
                return Promise.reject(result.toString());
            }
            return Promise.resolve(response);
        });
    }

    // #endregion Initialization

    /////////////////////
    // #region Get
    /////////////////////

    /**
     * Returns the default project configuration.
     * @returns {BuildConfigType}
     */
    getDefaultConfig() {
        return {
            logHeading: true
        };
    }

    static async _getFileConfig(_cwd = cwd) {
        const projectConfigPath = _cwd + '/src/arpadroid.config.js';
        if (existsSync(projectConfigPath)) {
            return await import(projectConfigPath).then(mod => mod.default || {});
        }
        return {};
    }

    getDependencies(sortOrder = DEPENDENCY_SORT) {
        return getDependencies(this, sortOrder);
    }

    /**
     * Returns the project path.
     * @param {BuildConfigType} [config]
     * @param {string} [name]
     * @returns {string | undefined}
     */
    getPath(config = this.config, name = this.name) {
        const path = this.path || config?.path || (basename(cwd) === name && cwd) || '';
        const locations = [path, `${cwd}/node_modules/@arpadroid/${name}`];
        if (name === 'test-project') {
            locations.unshift(`${cwd}/test/${name}`);
        }
        if (basename(cwd) === name) {
            locations.unshift(cwd);
        }
        const location = locations.find(loc => existsSync(loc));
        if (location) return location;
        log.error(`Could not determine path for project ${name}`, {
            name,
            path,
            locations
        });
    }

    /**
     * Returns the project scripts.
     * @returns {Record<string, string | undefined>}
     */
    getScripts() {
        return /** @type {Record<string, string | undefined>} */ (this.pkg?.scripts || {});
    }

    /**
     * Returns the module path.
     * @returns {string | undefined}
     */
    getModulePath() {
        return resolve(__dirname, '..', '..');
    }

    async getConfig() {
        await this.promise;
        return await this.getBuildConfig();
    }

    /**
     * Returns the build configuration.
     * @param {BuildConfigType} clientConfig
     * @param {boolean} useCache
     * @returns {Promise<BuildConfigType>}
     */
    async getBuildConfig(clientConfig = {}, useCache = true) {
        if (useCache && this.buildConfig) {
            return this.buildConfig;
        }
        this.buildConfig = await getBuildConfig(this, clientConfig);
        return this.buildConfig;
    }

    getBuildConstants() {
        return {
            SLIM,
            MINIFY,
            STORYBOOK
        };
    }

    /**
     * Returns the build time in seconds.
     * @returns {string | false | 0 | undefined}
     */
    getBuildSeconds() {
        return (
            this.buildEndTime &&
            this.buildStartTime &&
            ((this.buildEndTime - this.buildStartTime) / 1000).toFixed(2)
        );
    }

    async getParentProject() {
        await this.promise;
        const config = await this.getBuildConfig();
        return (config.parent && PROJECT_STORE[config.parent]) || null;
    }

    async getParentConfig() {
        const proj = await this.getParentProject();
        return await proj?.getConfig();
    }

    /**
     * Returns a specific value from the parent project configuration.
     * @param {keyof BuildConfigType} key
     * @returns {Promise<BuildConfigType[keyof BuildConfigType] | undefined>}
     */
    async getParentConfigValue(key) {
        const parentConfig = await this.getParentConfig();
        return parentConfig?.[key];
    }

    // #endregion Get

    ////////////////////
    // #region Set
    ////////////////////

    /**
     * Sets the project configuration.
     * @param {BuildConfigType} config
     */
    setConfig(config) {
        this.config = Object.assign(this.getDefaultConfig(), config);
    }

    // #endregion Set

    /////////////////////
    // #region API
    ////////////////////

    validate() {
        if (!this.path || !existsSync(this.path)) {
            log.error(`Project ${this.name} does not exist`);
            return `Project ${this.name} does not exist`;
        }
        return true;
    }

    /**
     * Tests the project.
     * @param {import('./project.types.js').ProjectTestConfigType} config
     * @returns {Promise<boolean | unknown>}
     */
    test(config = {}) {
        this.projectTest = new ProjectTest(this);
        return this.projectTest.test(config);
    }

    /**
     * Cleans all project build files and caches.
     * @param {{ reInstall?: boolean, reBuild?: boolean }} [opt]
     * @returns {Promise<boolean>}
     */
    async clean(opt = {}) {
        const { reInstall = true, reBuild = false } = opt;
        log.arpadroid(this.name);
        const logResolve = await log.task('', 'Cleaning up project build files and caches.', {
            icon: '🧹',
            doneMessage: 'Clean-up complete.'
        });

        await this?.promise;
        await cleanupFiles(this);
        if (reInstall || reBuild) {
            await this.install();
        }
        reBuild && (await this.build());
        logResolve?.();
        return true;
    }

    // #endregion

    ////////////////////////////
    // #region Install
    ///////////////////////////

    getInstallCmd() {
        return `cd ${this.path} && npm install --include=peer && npm audit fix --include=peer`;
    }

    getUpdateCmd() {
        return `cd ${this.path} && npm update --save`;
    }

    async install() {
        log.task('', 'Installing project 📦 ▰▱▱▱');
        return spawnSync(this.getInstallCmd(), { shell: true, stdio: 'inherit' });
    }

    // #endregion Install

    ////////////////////////////
    // #region Build
    ////////////////////////////
    /**
     * Builds the project.
     * @param {BuildConfigType} clientConfig
     * @returns {Promise<boolean>}
     */
    async build(clientConfig = {}) {
        const config = await this.initializeBuild(clientConfig);
        runHook(this, 'onBuildStart', config);
        const { slim } = config;
        if (!slim && IS_DEV) {
            await linkProjects();
        }
        !slim && (await this.buildDependencies(config));
        this.themesBundler = await bundleStyles(this, config);
        await compileStyles(this, config);
        await this.bundleI18n(config);
        process.env.ARPADROID_BUILD_CONFIG = JSON.stringify(config);
        await this.runBuild(config);
        await buildTypes(this, config);
        await buildCustomElementsManifest(this, { minify: true }, config);
        await this.runDeferredOperations();
        STORYBOOK && runStorybook(this, config);
        this.buildEndTime = Date.now();
        !slim && this.buildLogResolve?.();
        runHook(this, 'onBuildEnd', config);
        return true;
    }

    /**
     * Initializes the build process.
     * @param {BuildConfigType} clientConfig
     * @returns {Promise<BuildConfigType>}
     */
    async initializeBuild(clientConfig = {}) {
        await this.close();
        this.deferredOperations = [];
        this.buildStartTime = Date.now();
        const config = await this.getBuildConfig(clientConfig, false);
        this.buildConfig = config;
        process.env.ARPADROID_BUILD_CONFIG = JSON.stringify(config);
        this.logBuild(config);
        await this.cleanBuild(config);
        mkdirSync(`${this.path}/dist`, { recursive: true });
        return Promise.resolve(config);
    }

    /**
     * Runs the build process.
     * @param {BuildConfigType} config
     * @returns {Promise<boolean | import('rollup').RollupWatcher>}
     */
    async runBuild(config) {
        const rollupConfig = await this.getRollupConfig();
        let promise;
        if (!config.slim && (config.watch || WATCH)) {
            promise = this.watch(rollupConfig, config, config.watchCallback);
        } else {
            promise = this.rollup(rollupConfig, config);
        }

        if (!config.slim && config.buildJS) {
            log.task(config?.isDependency ? this.name : '', 'Rolling up.', {
                icon: jsStamp,
                doneMessage: 'Rollup done.',
                promise
            });
        }
        await promise;
        return true;
    }

    async runDeferredOperations() {
        const count = this.deferredOperations.length;
        if (!count) return true;
        log.task(this.buildConfig?.isDependency ? this.name : '', `Running ${count} deferred operations.`);
        for (const item of this.deferredOperations) {
            log.task(item.name || this.name, `${item.description}`);
            await item.operation();
        }
        return true;
    }

    async getRollupConfig() {
        const rollupConfigFile = `${this.path}/src/rollup.config.mjs`;
        return fs.existsSync(rollupConfigFile) ? (await import(rollupConfigFile)).default : [];
    }

    /**
     * Builds the project dependencies.
     * @param {BuildConfigType} buildConfig
     * @returns {Promise<boolean | void>}
     */
    async buildDependencies(buildConfig) {
        if (!buildConfig.buildDeps) return;
        const { promise, projects } = await buildDependencies(this, buildConfig);
        promise &&
            log.task(buildConfig?.isDependency ? this.name : '', 'Building dependencies.', {
                icon: '🏗️  ',
                promise: promise || Promise.reject(),
                doneMessage: 'Dependencies done.'
            });
        const response = await promise;
        this.dependencyProjects = projects || [];
        for (const dependency of projects || []) {
            if (
                existsSync(`${dependency.path}/tsconfig.json`) ||
                !existsSync(`${dependency.path}/src/arpadroid.config.js`)
            ) {
                continue;
            }
            const dependencyConfig = await dependency.getBuildConfig(
                {
                    slim: true,
                    isDependency: true,
                    parent: this.name
                },
                false
            );
            await buildCustomElementsManifest(dependency, { minify: true }, dependencyConfig);
        }
        return response;
    }

    /**
     * Logs the build process.
     * @param {BuildConfigType} config
     * @returns {void}
     */
    logBuild(config) {
        if (!config?.slim) {
            config.logHeading && log.arpadroid(config.logo || this.name);
            const msg = 'Building ' + logStyle.dep(`@arpadroid/${this.name}`) + '.';
            this.buildLogResolve = log.task(config?.isDependency ? this.name : '', msg, {
                icon: '👷',
                doneMessage: () => {
                    const file = path.join(this.path || '', 'dist', `arpadroid-${this.name}.js`);
                    const fileLog = existsSync(file) ? fileSizeLog(file) : '';
                    return `Build complete! 👾 ${fileLog}`;
                }
            });
        }
    }

    /**
     * Cleans up the build directory.
     * @param {BuildConfigType} config
     * @returns {Promise<boolean>}
     */
    async cleanBuild(config = {}) {
        !config?.slim && log.task(config?.isDependency ? this.name : '', 'Cleaning up.', { icon: '🧹' });
        if (existsSync(`${this.path}/dist`)) {
            rmSync(`${this.path}/dist`, { recursive: true, force: true });
        }
        return true;
    }

    // #endregion Build

    /////////////////////////////
    // #region Rollup
    /////////////////////////////

    /**
     * Preprocesses rollup configs with resolved paths.
     * @param {RollupOptions[]} configs
     */
    preprocessRollupConfigs(configs) {
        for (const conf of configs) {
            this.preprocessRollupConfig(conf);
        }
    }

    /**
     * Preprocesses a single rollup config with resolved paths.
     * @param {RollupOptions} conf
     */
    preprocessRollupConfig(conf) {
        // @ts-ignore - preProcessInputs handles the type conversion
        conf.input = this.preProcessInputs(conf.input);
        const output = conf?.output;
        if (output && !Array.isArray(output) && output.file) {
            // Only prepend path if output.file is a relative path
            if (!path.isAbsolute(output.file)) {
                output.file = `${this.path}/${output.file}`;
            }
        }
    }

    /**
     * Bundles a single rollup config.
     * @param {RollupOptions} conf
     */
    async bundleConfig(conf) {
        const bundle = await rollup(conf);
        if (!conf.output) return;
        const outputs = Array.isArray(conf.output) ? conf.output : [conf.output];
        for (const output of outputs) await bundle.write(output);
    }

    /**
     * Bundles the project using rollup.
     * @param {RollupOptions[]} configs
     * @param {BuildConfigType} config
     * @returns {Promise<boolean>}
     */
    async rollup(configs, config = {}) {
        if (config.buildJS !== true) return true;
        this.preprocessRollupConfigs(configs);
        await Promise.all(configs.map(conf => this.bundleConfig(conf)));
        return true;
    }

    /**
     * Preprocesses the input paths.
     * @param {InputOption | InputOption[] | undefined} inputs
     * @returns {InputOption | InputOption[] | undefined}
     */
    preProcessInputs(inputs) {
        if (Array.isArray(inputs)) {
            return inputs.map(input => this.preProcessInput(input));
        }
        return (inputs && this.preProcessInput(inputs)) || undefined;
    }

    /**
     * Preprocesses the input path.
     * @param {InputOption} input
     * @returns {InputOption}
     */
    preProcessInput(input) {
        if (typeof input === 'string' && input.startsWith('./')) {
            input = input.slice(2);
        }
        return `${this.path}/${input}`;
    }

    /**
     * Watches the project for file changes.
     * @param {RollupOptions[]} configs
     * @param {BuildConfigType} config
     * @param {(payload: Record<string, any>) => void} [callback]
     * @returns {Promise<boolean | import('rollup').RollupWatcher>}
     */
    async watch(configs, config, callback) {
        const { slim } = config;
        if (!configs?.length) {
            return Promise.resolve(true);
        }
        this.preprocessRollupConfigs(configs);
        if (!slim) {
            log.task(config?.isDependency ? this.name : '', 'Watch mode enabled.', { icon: '👁️  ' });
        }
        this.watcher = rollupWatch(configs);
        const changedFiles = new Set();
        this.watcher.on('change', id => {
            changedFiles.add(id);
        });
        return new Promise(resolve => {
            let initialized = false;
            this.watcher?.on('event', async event => {
                if (event.code === 'ERROR') {
                    log.error('Error', event.error);
                    resolve(false);
                }
                callback?.(event);
                if (event.code === 'END') {
                    if (!initialized) {
                        initialized = true;
                        resolve(/** @type {import('rollup').RollupWatcher} */ (this.watcher));
                        return;
                    }
                    log.task(config?.isDependency ? this.name : '', 'Bundle rebuilt.', { icon: jsStamp });
                    const files = new Set(changedFiles);
                    changedFiles.clear();
                    const hasTypesChange = [...files].some(file => file.endsWith('.d.ts'));
                    if (hasTypesChange) {
                        await buildTypes(this, { ...config, watch: false });
                    }
                    await updateManifest(this, files);
                }
            });
        });
    }

    // #endregion Rollup

    /////////////////////////////
    // #region i18n
    /////////////////////////////
    /**
     * Bundles the i18n files.
     * @param {BuildConfigType} config
     * @returns {Promise<boolean>}
     */
    async bundleI18n({ buildI18n, slim }) {
        if (buildI18n !== true || slim) return true;
        this.i18nFiles = await compileI18n(this);
        return true;
    }

    // #endregion i18n

    /////////////////////////////
    // #region Cleanup
    /////////////////////////////

    /**
     * Closes all watchers and cleans up resources.
     * @returns {Promise<void>}
     */
    async close() {
        const dependencyProjects = /** @type {Project[]} */ (this.dependencyProjects || []);
        for (const dependency of dependencyProjects) {
            await dependency.close();
        }
        this.dependencyProjects = [];
        this.themesBundler?.commonTheme?.clearWatchers?.();
        for (const theme of this.themesBundler?.themes || []) {
            theme.clearWatchers?.();
        }
        this.themesBundler = undefined;

        if (this.typesWatcher?.exitCode === null) {
            this.typesWatcher.kill();
        }
        this.typesWatcher = undefined;

        await Promise.all([this.watcher, ...this.watchers].map(watcher => watcher?.close?.()));
        this.watcher = undefined;
        this.watchers = [];
        await closeStorybook(this);
    }

    /**
     * Handles termination signals for cleanup.
     * @param {string} signal
     */
    async handleCloseSignal(signal) {
        try {
            if (!this.buildConfig?.isDependency) {
                log.task(this.buildConfig?.isDependency ? this.name : '', 'Shutting down...');
            }
            await this.close();
        } catch (err) {
            console.log('ERROR');
            log.error(`Error during shutdown of project ${this.name}:`, {
                err,
                signal
            });
        } finally {
            if (!this.buildConfig?.isDependency) {
                log.success('Have a nice day ;)');
            }
            process.exit(0);
        }
    }

    // #endregion Cleanup
}

export default Project;
