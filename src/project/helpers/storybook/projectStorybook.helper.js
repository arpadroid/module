/* eslint-disable security/detect-non-literal-fs-filename */
/**
 * @typedef {import('../../../rollup/builds/rollup-builds.mjs').BuildConfigType} BuildConfigType
 * @typedef {import('../../project.mjs').default} Project
 * @typedef {import('../../../rollup/builds/rollup-builds.types.js').TestMatchType} TestMatchType
 */
import { spawn, execSync } from 'child_process';
import { existsSync, cpSync, globSync, rmSync, statSync } from 'fs';
import { watch as chokidarWatch } from 'chokidar';
import { log } from '@arpadroid/logger';
import { isHTTPServerRunning, runServer, stopHTTPServer } from '@arpadroid/tools-node';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import { join, resolve } from 'path';
import { getProject } from '../../projectStore.mjs';
import { modulesRoot } from '../../../storybook/main/mainResolutions.js';

const cwd = process.cwd();
const argv = /** @type {{watch?: boolean, storybook?: number}} */ (yargs(hideBin(process.argv)).argv || {});

const storyGlob = 'src/**/*.stories.{js,jsx,ts,tsx}';

/**
 * Converts a project root into a Storybook-compatible story glob.
 * Existing glob patterns and explicit files are preserved as-is.
 * @param {string} pattern
 * @returns {string}
 */
function normalizeStoryPattern(pattern) {
    const resolved = resolve(pattern);
    if (/[*?{}\[\]]/.test(pattern)) {
        return resolved;
    }
    if (existsSync(resolved) && statSync(resolved).isDirectory()) {
        return join(resolved, storyGlob);
    }
    return resolved;
}

/**
 * Removes Snap-injected GTK/GIO environment variables that conflict with Playwright's WebKit.
 * VS Code's Snap package injects library paths from /snap/ that cause WebKit's WPENetworkProcess
 * to load an incompatible libpthread, resulting in "WebKit encountered an internal error".
 * @param {Record<string, string | undefined>} env
 * @returns {Record<string, string | undefined>}
 */
function cleanSnapEnv(env) {
    const snapVars = [
        'GIO_MODULE_DIR',
        'GTK_PATH',
        'GTK_EXE_PREFIX',
        'LOCPATH',
        'GSETTINGS_SCHEMA_DIR',
        'GTK_IM_MODULE_FILE'
    ];
    const cleaned = { ...env };
    for (const key of snapVars) {
        const value = cleaned[key];
        if (typeof value === 'string' && value.includes('/snap/')) {
            const origKey = `${key}_VSCODE_SNAP_ORIG`;
            cleaned[key] = cleaned[origKey] || undefined;
        }
    }
    return cleaned;
}

/////////////////////////////////
// #region Get
/////////////////////////////////

/**
 * Returns the Storybook port number from the project configuration, environment variables, or command-line arguments.
 * @param {Project} project
 * @returns {Promise<number>} The Storybook port number.
 */
export async function getStorybookPort(project) {
    const projectConfig = await project.getBuildConfig();
    return Number(projectConfig?.storybook_port || argv?.storybook || process.env.STORYBOOK_PORT || 6006);
}

/**
 * Returns the story patterns from the project configuration or defaults to a standard pattern.
 * @param {Project | undefined} project
 * @returns {string[]} An array of glob patterns for Storybook stories.
 */
export function getStoryPatterns(project = getProject()) {
    let patterns = project?.buildConfig?.storybook?.stories;
    if (!patterns) patterns = [join(project?.path || '', storyGlob)];
    if (patterns?.length && !Array.isArray(patterns)) {
        patterns = [String(patterns)];
    }
    if (Array.isArray(patterns)) {
        patterns = patterns.map(pattern => normalizeStoryPattern(String(pattern)));
    }
    return /** @type {string[]} */ (patterns);
}

/**
 * Returns an array of paths to Storybook story files for the given project.
 * @param {Project} project
 * @returns {string[]}
 */
export function getStories(project) {
    const patterns = getStoryPatterns(project);
    /** @type {string[]} */
    const stories = [];
    Array.isArray(patterns) &&
        patterns?.forEach(pattern => {
            const path = resolve(pattern);
            const found = globSync(path);
            stories.push(...found);
        });
    return stories;
}

/**
 * Returns the number of Storybook story files for the given project.
 * @param {Project} project
 * @returns {number}
 */
export function getStoryCount(project) {
    return getStories(project).length;
}

/**
 * Checks if the given project has any Storybook story files.
 * @param {Project} project
 * @returns {boolean}
 */
export function hasStories(project) {
    return getStoryCount(project) > 0;
}

/**
 * Returns the storybook configuration path.
 * @param {Project} project
 * @returns {string}
 */
export function getStorybookConfigPath(project) {
    const locations = [`${project.path}/.storybook`, `${project.getModulePath()}/.storybook`];
    const loc = locations.find(location => existsSync(location));
    if (!loc) {
        log.error(`Storybook configuration not found for project "${project.name}"`);
    }
    return loc || `${project.path}/.storybook`;
}

// #endregion Get

/////////////////////////////////
// #region Scripts
/////////////////////////////////

/**
 * Returns the Vite preview script path.
 * @returns {string}
 */
export function getHTTPServerScript() {
    return join(modulesRoot, 'vite', 'bin', 'vite.js');
}

/**
 * Returns the storybook script path.
 * @returns {string}
 */
export function getStorybookScript() {
    return join(modulesRoot, '.bin', 'storybook');
}

/**
 * Returns the Vitest script path.
 * @returns {string}
 */
export function getStorybookTestScript() {
    return join(modulesRoot, '.bin', 'vitest');
}

/**
 * Returns the Vitest config path for Storybook tests.
 * @param {Project} project
 * @returns {string}
 */
export function getStorybookVitestConfigPath(project) {
    const modulePath = project.getModulePath();
    return `${modulePath}/src/storybook/vitest.config.mjs`;
}

// #endregion Scripts

/////////////////////////////
// #region Commands
/////////////////////////////

/**
 * Returns the http-server command.
 * @param {Project} project
 * @param {number} port
 * @returns {string}
 */
export function getHTTPServerCmd(project, port) {
    const viteScript = getHTTPServerScript();
    return `${viteScript} preview --outDir storybook-static --host 127.0.0.1 --port ${port} --strictPort`;
}

/**
 * Returns the storybook command.
 * @param {Project} project
 * @param {number} port
 * @param {boolean} open
 * @returns {string}
 */
export function getStorybookCmd(project, port, open = true) {
    const configPath = getStorybookConfigPath(project);
    const script = getStorybookScript();
    const openFlag = open ? ' --open' : '';
    return `node ${script} dev -p ${port} --host localhost -c "${configPath}"${openFlag}`;
}

/**
 * Returns the storybook build command.
 * @param {Project} project
 * @returns {string}
 */
export function getStorybookBuildCmd(project) {
    const configPath = getStorybookConfigPath(project);
    const script = getStorybookScript();
    return `node ${script} build -c "${configPath}"`;
}

/**
 * Returns the Storybook Vitest test command.
 * @param {Project} project
 * @returns {string}
 */
export function getStorybookTestCmd(project) {
    const script = getStorybookTestScript();
    const vitestConfig = getStorybookVitestConfigPath(project);
    const run = !argv.watch ? '--run' : '';
    const watch = argv.watch ? '--watch' : '';
    const query = /** @type {{query?: string}} */ (argv).query;
    const filter = query ? ` "${query}"` : '';
    return `${script} --project=storybook --config "${vitestConfig}" ${watch} ${run}${filter}`;
}

/**
 * Returns the storybook CI command.
 * @param {Project} project
 * @param {number} port
 * @returns {Promise<string>}
 */
export async function getStorybookCICmd(project, port) {
    const httpServerCmd = getHTTPServerCmd(project, port);
    const buildCmd = getStorybookBuildCmd(project);
    const path = project.path;
    const cmd = `cd ${path} && rm -rf ${path}/storybook-static && ${buildCmd} && ${httpServerCmd}`;
    return cmd;
}

/**
 * Starts a Storybook child process with the common dev configuration.
 * @param {Project} project
 * @param {string} cmd
 * @param {Record<string, unknown>} spawnConfig
 * @returns {import('child_process').ChildProcess}
 */
function spawnStorybook(project, cmd, spawnConfig) {
    return spawn(cmd, {
        shell: true,
        stdio: 'inherit',
        cwd: project.path,
        ...spawnConfig,
        env: Object.assign({}, process.env, spawnConfig.env, {
            ARPADROID_STORYBOOK_CHILD: '1'
        })
    });
}

/**
 * Watches storybook source directories and restarts the Storybook dev server when files change.
 * Covers both the base @arpadroid/module addon sources and the current project's own storybook sources.
 * The watcher is persistent — it survives across restarts and kills Storybook by port rather than
 * by child process reference, avoiding shell signal-propagation issues with `shell: true` spawns.
 * @param {Project} project
 * @param {number} port
 * @param {Record<string, unknown>} spawnConfig
 */
function watchStorybookSources(project, port, spawnConfig) {
    const { path = '' } = project;

    const moduleStorybookDir = join(project.getModulePath() || '', 'src', 'storybook');
    const projectStorybookDir = join(path, 'src/storybook');
    const watchPaths = /** @type {string[]} */ (
        [
            existsSync(moduleStorybookDir) && moduleStorybookDir,
            existsSync(projectStorybookDir) && projectStorybookDir
        ].filter(Boolean)
    );

    if (!watchPaths.length) return;

    log.task('', `Watching storybook sources for changes:\n  ${watchPaths.join('\n  ')}`);

    let restarting = false;

    const watcher = chokidarWatch(watchPaths, {
        ignoreInitial: true,
        awaitWriteFinish: { stabilityThreshold: 200 }
    });
    project.storybookSourceWatcher = watcher;
    watcher.on('all', (event, filePath) => {
        clearTimeout(project.storybookDebounceTimer);
        project.storybookDebounceTimer = setTimeout(async () => {
            project.storybookDebounceTimer = undefined;
            if (restarting) return;
            restarting = true;
            log.task(project.name, `Storybook source changed (${event}: ${filePath}), restarting...`);
            await stopHTTPServer({ port });
            const child = spawnStorybook(project, getStorybookCmd(project, port, false), spawnConfig);
            child.on('error', err => log.error(`Storybook error: ${err}`));
            restarting = false;
        }, 400);
    });
}

// #endregion Commands

/////////////////////////////
// #region APIs
/////////////////////////////
/**
 * Closes the Storybook source watcher and server owned by a project.
 * @param {Project} project
 * @param {number} [port]
 * @returns {Promise<void>}
 */
export async function closeStorybook(project, port = project.buildConfig?.storybook_port) {
    clearTimeout(project.storybookDebounceTimer);
    project.storybookDebounceTimer = undefined;
    if (project.storybookSourceWatcher) {
        await project.storybookSourceWatcher.close();
        project.storybookSourceWatcher = undefined;
    }
    const numericPort = typeof port === 'number' && Number.isFinite(port) ? port : undefined;
    if (numericPort && (await isHTTPServerRunning(numericPort, 'localhost'))) {
        log.task('', `Stopping Storybook on port ${numericPort}`);
        await stopHTTPServer({ port: numericPort });
    }
}
/**
 * Runs the storybook.
 * @param {Project} project
 * @param {BuildConfigType} config
 * @param {Record<string, unknown>} spawnConfig
 * @returns {Promise<any>}
 */
export async function runStorybook(project, config, spawnConfig = {}) {
    const { slim, storybook_port, verbose, storybook } = config;
    if (!storybook_port || slim) return Promise.resolve(false);
    const port = storybook_port || 6006;
    await closeStorybook(project, port);
    const cmd = getStorybookCmd(project, port);
    return new Promise((resolve, reject) => {
        const child = spawnStorybook(project, cmd, spawnConfig);
        child.on('message', message => {
            resolve(message);
            verbose && log.info('Message from Storybook process:' + message);
        });
        child.on('close', code => {
            resolve(code === 0);
        });
        child.on('error', err => reject(err));

        if (argv.watch && storybook?.managerCache === false) {
            watchStorybookSources(project, port, spawnConfig);
        }
    });
}

/**
 * Builds the storybook static site.
 * @param {Project} project
 * @param {{verbose?: boolean, slim?: boolean}} options
 * @returns {boolean}
 * @throws {Error}
 */
export function buildStorybook(project, { verbose } = {}) {
    try {
        log.task(project.name, 'Building Storybook ▰▰▰▱');
        rmSync(join(project.path || cwd, 'storybook-static'), { recursive: true, force: true });
        execSync(getStorybookBuildCmd(project), {
            shell: '/bin/sh',
            stdio: verbose ? 'inherit' : 'ignore',
            cwd: project.path
        });
        return true;
    } catch (err) {
        log.error(`Storybook build failed for project "${project.name}": ${err}`);
        throw err;
    }
}

/**
 * Runs the storybook server in detached mode.
 * @param {Project} project
 * @param {number} port
 * @param {Record<string, unknown>} cmdConfig
 * @returns {Promise<import('child_process').ChildProcess>}
 */
export async function runStorybookServer(project, port, cmdConfig = {}) {
    // start http-server as a detached process so this function can return while the server continues
    return new Promise(resolve => {
        const cmd = getHTTPServerCmd(project, port);
        const child = runServer(cmd, { port, cmdConfig }, () => resolve(child));
        log.task(project.name, `Started http-server (pid ${child.pid})`);
    });
}

/**
 * Runs the storybook in CI mode: builds static site then launches http-server detached and waits until responsive.
 * @param {Project} project
 * @param {BuildConfigType} options
 * @param {Record<string, unknown>} spawnConfig
 * @returns {Promise<any>} Resolves with the pid of the http-server process.
 */
export async function runStorybookCI(project, options, spawnConfig = {}) {
    const { verbose, storybook_port = 6666, slim } = options;
    if (slim) {
        return Promise.resolve(false);
    }
    const isServerRunning = await isHTTPServerRunning(storybook_port, 'localhost');
    if (isServerRunning) {
        log.task(project.name, `Stopping existing Storybook on port ${storybook_port}...`);
        await stopHTTPServer({ port: storybook_port });
    }
    buildStorybook(project, { verbose });
    return await runStorybookServer(project, storybook_port, spawnConfig);
}

/**
 * Runs the storybook tests using the Vitest addon.
 * @param {Project} project
 * @param {number} port
 * @returns {Promise<boolean | Error>} Resolves to true if tests pass, false if they fail, or an Error if the process encounters an error.
 */
export async function runStorybookTests(project, port) {
    const STORYBOOK_CONFIG_DIR = getStorybookConfigPath(project);
    const cmd = getStorybookTestCmd(project);
    const env = cleanSnapEnv({
        ...process.env,
        PROJECT_PATH: project.path,
        STORYBOOK_CONFIG_DIR,
        STORYBOOK_TEST: 'true',
        STORYBOOK_URL: `http://localhost:${port}`,
        STORYBOOK_PORT: String(port)
    });

    const child = spawn(cmd, [], {
        shell: '/bin/sh',
        stdio: 'inherit',
        cwd: project.path,
        env
    });

    return new Promise(resolve => {
        child.on('close', code => {
            if (code === 0) resolve(true);
            else resolve(new Error('Storybook Vitest tests failed'));
        });
        child.on('error', err => {
            resolve(err);
        });
    });
}

// #endregion APIs

//////////////////////////////
// #region Install
//////////////////////////////

/**
 * Checks if Storybook can be installed for the project based on its configuration and parent project.
 * @param {Project} moduleProject
 * @returns {Promise<false|{parent?: Project, config?: BuildConfigType}>} A promise that resolves to the parent project if Storybook can be installed, false otherwise.
 */
export async function initializeInstall(moduleProject) {
    const config = moduleProject?.buildConfig || {};
    const { slim } = config;
    if (!slim) return false;
    const parent = await moduleProject.getParentProject();
    if (!parent) return false;
    await parent.promise;
    const parentConfig = await parent.getBuildConfig();
    return parentConfig.buildType === 'uiComponent' ? { parent, config: parentConfig } : false;
}

/**
 * Checks if Storybook configuration files exist in the project, otherwise creates them by copying from the appConfig directory.
 * @param {Project} moduleProject
 * @returns {Promise<void>} A promise that resolves when the function is complete.
 */
export async function installStorybook(moduleProject) {
    const { parent } = (await initializeInstall(moduleProject)) || {};
    if (!parent) return;
    const configPath = join(parent?.path || cwd, '.storybook');
    const appConfigPath = join(moduleProject.path || cwd, 'src', 'install', 'appConfig');

    if (!existsSync(configPath)) {
        const filesPath = join(appConfigPath, '.storybook');
        log.task(moduleProject.name, 'Copying Storybook configuration files to project...');
        cpSync(filesPath, configPath, { recursive: true });
    }

    const vitestConfigPath = join(parent?.path || cwd, 'vitest.config.mjs');
    if (!existsSync(vitestConfigPath)) {
        const vitestConfigSrc = join(appConfigPath, 'vitest.config.mjs');
        log.task(
            moduleProject.name,
            `Copying Storybook Vitest configuration file "${parent?.name}" project...`
        );
        cpSync(vitestConfigSrc, vitestConfigPath);
    }
}

// #endregion Install
