/* eslint-disable security/detect-non-literal-fs-filename */
import {
    isSlim,
    shouldWatch,
    preProcessDependencies,
    getBuildConfig,
    getInput,
    getExternal,
    getBuild,
    getFatPlugins,
    getSlimPlugins,
    getPlugins,
    getAliases,
    getCopyTargets
} from './rollup-builds.mjs';
import Project from '../../project/project.mjs';
import watchDeps from '../plugins/watchDeps.mjs';
import { rollup } from 'rollup';
import path from 'path';
import fs from 'node:fs';
import os from 'node:os';
import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, jest } from '@jest/globals';
import { TEST_PROJECT_PATH } from '../../project/tests/projectTest.util.mjs';

describe('rollup-builds', () => {
    // Store original env vars
    const originalEnv = { ...process.env };

    beforeEach(() => {
        // Reset environment variables before each test
        delete process.env.arpadroid_slim;
        delete process.env.arpadroid_watch;
        delete process.env.ARPADROID_BUILD_CONFIG;
        delete process.env.deps;
        delete process.env.production;
    });

    afterEach(() => {
        // Restore original environment
        process.env = { ...originalEnv };
    });

    beforeAll(() => {
        jest.spyOn(console, 'log').mockImplementation(() => {});
        jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    describe('isSlim', () => {
        it('should return correct boolean based on env', () => {
            expect(isSlim()).toBe(false);

            process.env.arpadroid_slim = 'true';
            expect(isSlim()).toBe(true);

            process.env.arpadroid_slim = 'false';
            expect(isSlim()).toBe(false);
        });
    });

    describe('shouldWatch', () => {
        it('should return correct boolean based on env', () => {
            expect(shouldWatch()).toBe(false);

            process.env.arpadroid_watch = 'true';
            expect(shouldWatch()).toBe(true);
        });
    });

    describe('preProcessDependencies', () => {
        it('should handle string, array, and edge cases', () => {
            expect(preProcessDependencies('ui,tools,i18n')).toEqual(['ui', 'tools', 'i18n']);
            expect(preProcessDependencies('ui , tools , i18n')).toEqual(['ui', 'tools', 'i18n']);
            expect(preProcessDependencies('ui')).toEqual(['ui']);
        });
    });

    describe('getBuildConfig', () => {
        it('should return config with defaults and merge options', () => {
            const config = getBuildConfig();
            expect(config.slim).toBe(false);
            expect(config.watch).toBe(false);

            const customConfig = getBuildConfig({ minify: true, deps: ['ui'] });
            expect(customConfig.minify).toBe(true);
            expect(customConfig.deps).toEqual(['ui']);
        });

        it('should respect and override environment config', () => {
            process.env.ARPADROID_BUILD_CONFIG = JSON.stringify({ buildTypes: true });
            expect(getBuildConfig().buildTypes).toBe(true);
            expect(getBuildConfig({ buildTypes: false }).buildTypes).toBe(false);
        });

        it('should handle deps based on slim mode', () => {
            const withDeps = getBuildConfig({ slim: false, deps: ['ui'] });
            expect(withDeps.deps).toEqual(['ui']);

            process.env.arpadroid_slim = 'true';
            expect(getBuildConfig().deps).toBeUndefined();
        });

        it('should throw on invalid JSON', () => {
            process.env.ARPADROID_BUILD_CONFIG = 'invalid-json';
            expect(() => getBuildConfig()).toThrow();
        });
    });

    describe('getInput', () => {
        /** @type {Project} */
        let project;
        /** @type {string} */
        let projectPath;

        beforeEach(() => {
            projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'arpa-input-'));
            const uiSource = path.join(projectPath, 'node_modules', '@arpadroid', 'ui', 'src');
            fs.mkdirSync(uiSource, { recursive: true });
            fs.writeFileSync(path.join(uiSource, 'index.js'), 'export {};');
            project = /** @type {Project} */ (/** @type {unknown} */ ({ path: projectPath }));
        });

        afterEach(() => {
            fs.rmSync(projectPath, { recursive: true, force: true });
        });

        it('should return simple entry for slim or no deps', () => {
            expect(getInput(project, { slim: true })).toBe('src/index.js');
            expect(getInput(project, { slim: false })).toBe('src/index.js');
        });

        it.each([
            { watch: false },
            { watch: true }
        ])('should include explicitly configured peer dependencies when watch is $watch', config => {
            const input = getInput(project, { slim: false, deps: ['ui'], ...config });

            expect(input).toEqual(['src/index.js', 'node_modules/@arpadroid/ui/src/index.js']);
        });

        it('should filter non-existent dependencies', () => {
            const input = getInput(project, { slim: false, deps: ['non-existent'] });
            expect(input).toEqual(['src/index.js']);
        });
    });

    describe('getExternal', () => {
        it('should handle external dependencies correctly', () => {
            expect(getExternal()).toEqual([]);
            expect(getExternal({})).toEqual([]);
            expect(getExternal({ external: [] })).toEqual([]);
            expect(getExternal({ external: ['ui', 'tools'] })).toEqual(['@arpadroid/ui', '@arpadroid/tools']);
        });

        it('should include context in slim mode', () => {
            process.env.arpadroid_slim = 'true';
            const external = getExternal({ external: ['ui'] });

            expect(external).toContain('@arpadroid/context');
            expect(external).toContain('@arpadroid/ui');
        });
    });

    describe('getCopyTargets', () => {
        it('resolves copy paths from the project directory', () => {
            const projectPath = path.join(os.tmpdir(), 'copy-target-project');
            const project = /** @type {Project} */ (
                /** @type {unknown} */ ({ name: 'copy-target-project', path: projectPath })
            );

            const targets = getCopyTargets(project);

            expect(targets[0]).toEqual({
                src: path.join(projectPath, 'src', 'i18n'),
                dest: path.join(projectPath, 'dist')
            });
            expect(targets).toHaveLength(1);
        });
    });

    describe('getFatPlugins', () => {
        it('should bundle peer dependencies outside watch mode', () => {
            const project = new Project('test-project', { path: TEST_PROJECT_PATH });
            const plugins = getFatPlugins(project, {});

            expect(plugins.some(plugin => plugin?.name === 'peer-deps-external')).toBe(false);
        });

        it('should bundle peer dependencies in watch mode', () => {
            const project = new Project('test-project', { path: TEST_PROJECT_PATH });
            const plugins = getFatPlugins(project, { watch: true });

            expect(plugins.some(plugin => plugin?.name === 'peer-deps-external')).toBe(false);
        });

        it('only enables compression when requested', () => {
            const project = new Project('test-project', { path: TEST_PROJECT_PATH });
            const devPlugins = getPlugins(project, { watch: true });
            const minifiedPlugins = getPlugins(project, { minify: true });

            expect(devPlugins.some(plugin => plugin?.name === 'terser')).toBe(false);
            expect(devPlugins.some(plugin => plugin?.name === 'gzip')).toBe(false);
            expect(minifiedPlugins.some(plugin => plugin?.name === 'terser')).toBe(true);
            expect(minifiedPlugins.some(plugin => plugin?.name === 'gzip')).toBe(true);
        });

        it('bundles configured dependencies and their shared peers', async () => {
            const projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'arpa-fat-build-'));
            const formsPath = path.join(projectPath, 'node_modules', '@arpadroid', 'forms', 'src');
            const toolsPath = path.join(projectPath, 'node_modules', '@arpadroid', 'tools');
            fs.mkdirSync(formsPath, { recursive: true });
            fs.mkdirSync(toolsPath, { recursive: true });
            fs.writeFileSync(
                path.join(formsPath, 'index.js'),
                "import { shared } from '@arpadroid/tools'; globalThis.formDependency = shared;"
            );
            fs.writeFileSync(path.join(toolsPath, 'package.json'), JSON.stringify({ main: 'index.js' }));
            fs.writeFileSync(path.join(toolsPath, 'index.js'), "export const shared = 'bundled-peer';");
            const entry = path.join(projectPath, 'entry.js');
            fs.writeFileSync(
                entry,
                "import '@arpadroid/forms'; import { shared } from '@arpadroid/tools'; globalThis.listDependency = shared;"
            );

            try {
                const project = /** @type {Project} */ (
                    /** @type {unknown} */ ({ name: 'test-project', path: projectPath })
                );
                const bundle = await rollup({
                    input: entry,
                    plugins: getFatPlugins(project, { deps: ['forms'] })
                });
                const { output } = await bundle.generate({ format: 'es' });
                expect(output[0].imports).toEqual([]);
                expect(output[0].code).toContain('bundled-peer');
                expect(output[0].code).toContain('formDependency');
                await bundle.close();
            } finally {
                fs.rmSync(projectPath, { recursive: true, force: true });
            }
        });

        it('continues to externalize peer dependencies in slim builds', () => {
            const project = new Project('test-project', { path: TEST_PROJECT_PATH });
            expect(getSlimPlugins(project, {}).some(plugin => plugin?.name === 'peer-deps-external')).toBe(true);
        });
    });

    describe('getAliases', () => {
        it('aliases symlinked local package sources in watch mode only', async () => {
            const projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'arpa-local-alias-'));
            const packageDirectory = path.join(projectPath, 'node_modules', '@arpadroid');
            const packageLink = path.join(packageDirectory, 'local-package');
            const localPackage = path.join(projectPath, 'local-package');
            fs.mkdirSync(path.join(localPackage, 'src'), { recursive: true });
            fs.writeFileSync(path.join(localPackage, 'src', 'index.js'), 'export {};');
            fs.mkdirSync(packageDirectory, { recursive: true });
            fs.symlinkSync(localPackage, packageLink, 'dir');

            try {
                const resolve = async (/** @type {string} */ id) => ({ id });
                const watchAliases = getAliases('consumer', [], { watch: true, projectPath });
                const productionAliases = getAliases('consumer', [], { watch: false, projectPath });
                const resolveImport = async (/** @type {any} */ plugin) => {
                    const hook = /** @type {any} */ (plugin?.resolveId);
                    const handler = typeof hook === 'function' ? hook : hook?.handler;
                    return handler?.call({ resolve }, '@arpadroid/local-package');
                };
                const watched = await resolveImport(watchAliases);
                const production = await resolveImport(productionAliases);

                expect(watched).toMatchObject({ id: path.join(packageLink, 'src', 'index.js') });
                expect(production).toBeNull();
            } finally {
                fs.rmSync(projectPath, { recursive: true, force: true });
            }
        });
    });

    describe('watchDeps', () => {
        it('discovers dependencies once and registers them before each build', async () => {
            /** @type {string[]} */
            const watchedFiles = [];
            const dependencyPath = path.join(process.cwd(), '..', 'ui');
            const i18nFile = path.join(
                dependencyPath,
                'src',
                'components',
                'pager',
                'i18n',
                'pager.i18n.en.json'
            );
            const sourceFile = path.join(dependencyPath, 'src', 'index.js');
            const getDependencies = jest.fn(() => [{ name: 'ui', path: dependencyPath }]);
            const bundleI18n = jest.fn((/** @type {{ buildI18n: boolean }} */ _config) =>
                Promise.resolve(true)
            );
            const project = /** @type {any} */ ({ getDependencies, bundleI18n });
            const plugin = watchDeps(project);
            const buildStart = plugin.buildStart;
            const buildStartHandler = typeof buildStart === 'function' ? buildStart : buildStart?.handler;
            const context = /** @type {any} */ ({
                addWatchFile: (/** @type {string} */ file) => watchedFiles.push(file)
            });
            if (buildStartHandler) {
                const options = /** @type {any} */ ({});
                buildStartHandler.call(context, options);
                buildStartHandler.call(context, options);
            }

            const watchChange = plugin.watchChange;
            const watchChangeHandler =
                typeof watchChange === 'function' ? watchChange : watchChange?.handler;
            if (watchChangeHandler) {
                await watchChangeHandler.call(context, sourceFile, { event: 'update' });
                await watchChangeHandler.call(context, i18nFile, { event: 'update' });
            }

            expect(getDependencies).toHaveBeenCalledTimes(1);
            expect(watchedFiles.filter(file => file === sourceFile)).toHaveLength(2);
            expect(watchedFiles.filter(file => file === i18nFile)).toHaveLength(2);
            expect(watchedFiles.every(file => /\.(?:[cm]?[jt]s|jsx|tsx|json)$/i.test(file))).toBe(true);
            expect(bundleI18n).toHaveBeenCalledTimes(1);
            expect(bundleI18n).toHaveBeenCalledWith({ buildI18n: true });
        });

        it('falls back to a compiled dependency bundle when source files are unavailable', () => {
            const projectPath = fs.mkdtempSync(path.join(os.tmpdir(), 'arpa-watch-dist-'));
            const dependencyPath = path.join(projectPath, 'node_modules', '@arpadroid', 'ui');
            const distFile = path.join(dependencyPath, 'dist', 'arpadroid-ui.js');
            fs.mkdirSync(path.dirname(distFile), { recursive: true });
            fs.writeFileSync(distFile, 'export {};');
            /** @type {string[]} */
            const watchedFiles = [];
            const project = /** @type {any} */ ({
                getDependencies: () => [{ name: 'ui', path: dependencyPath }],
                bundleI18n: jest.fn()
            });

            try {
                const plugin = watchDeps(project);
                const buildStart = plugin.buildStart;
                const handler = typeof buildStart === 'function' ? buildStart : buildStart?.handler;
                const context = /** @type {any} */ ({
                    addWatchFile: (/** @type {string} */ file) => watchedFiles.push(file)
                });
                const options = /** @type {any} */ ({});
                handler?.call(context, options);

                expect(watchedFiles).toEqual([distFile]);
            } finally {
                fs.rmSync(projectPath, { recursive: true, force: true });
            }
        });
    });

    describe('getBuild', () => {
        /** @type {import('./rollup-builds.types.js').BuildConfigType} */
        const baseConfig = {
            path: TEST_PROJECT_PATH,
            buildTypes: false,
            buildStyles: false,
            buildType: 'uiComponent'
        };

        it('should return valid build config for library and uiComponent', () => {
            const lib = getBuild('test-project', baseConfig);
            expect(lib.build).toBeDefined();
            expect(lib.appBuild).toBeDefined();
            expect(lib.project).toBeInstanceOf(Project);
            expect(lib.Plugins).toBeDefined(); // @ts-ignore
            expect(lib.Plugins?.dts).toBeDefined();
            expect(lib.typesBuild?.input).toBeDefined();
            expect(lib.typesBuild?.output).toEqual({
                file: 'dist/@types/types.d.ts',
                format: 'es'
            });
            expect(/** @type {import('rollup').OutputOptions} */ (lib?.output)?.format).toBe('esm');

            const ui = getBuild('test-project', baseConfig);
            expect(ui.build).toBeDefined();
            expect(Array.isArray(ui.build)).toBe(true);
            expect(ui.plugins).toBeDefined();
        });

        it('should return empty object for invalid build name', () => {
            expect(
                getBuild('test-project', {
                    ...baseConfig, // @ts-ignore
                    buildType: 'invalidBuildName'
                })
            ).toEqual({});
        });

        it('should configure project and plugins correctly', () => {
            const result = getBuild('test-project', baseConfig);

            expect(result?.project?.name).toBe('test-project');
            expect(result?.Plugins?.terser).toBeDefined();
            expect(result?.Plugins?.nodeResolve).toBeDefined(); // @ts-ignore
            expect(result?.output?.file).toContain('arpadroid-test-project.js');
        });

        it('should handle slim mode and custom config', () => {
            process.env.arpadroid_slim = 'true';
            const result = getBuild('test-project', {
                ...baseConfig,
                minify: true,
                deps: ['my-dep']
            });

            expect(result?.buildConfig?.slim).toBe(true);
            expect(result?.buildConfig?.minify).toBe(true);
            expect(result?.buildConfig?.deps).toEqual(['my-dep']);
        });

        it('should call processBuilds callback only when not slim', () => {
            let called = false;

            getBuild('test-project', {
                ...baseConfig,
                slim: false,
                processBuilds: () => {
                    called = true;
                }
            });
            expect(called).toBe(true);

            called = false;
            process.env.arpadroid_slim = 'true';
            getBuild('test-project', {
                ...baseConfig,
                processBuilds: () => {
                    called = true;
                }
            });
            expect(called).toBe(false);
        });
    });

    describe('integration', () => {
        it('should create valid rollup config with complex options', () => {
            const result = getBuild('test-project', {
                buildType: 'library',
                path: TEST_PROJECT_PATH,
                deps: ['ui', 'tools'],
                external: ['services'],
                aliases: ['context'],
                buildTypes: false,
                buildStyles: false
            });

            const config = result?.build?.[0];
            expect(config?.input).toBeDefined();
            expect(config?.output).toBeDefined();
            expect(Array.isArray(config?.plugins)).toBe(true);
            expect(result?.buildConfig?.deps).toEqual(['ui', 'tools']);
            expect(result?.buildConfig?.external).toEqual(['services']);
        });
    });
});
