#!/usr/bin/env node
/* eslint-disable security/detect-non-literal-fs-filename */
/**
 * Coordinates a suite-wide release across all local @arpadroid/* sibling projects:
 * 1. Bumps each project's version (and syncs @arpadroid/* dependency ranges) via version-project.mjs.
 * 2. Runs `npm run prepublishOnly` in each project to validate build/types/lint/tests.
 * 3. Optionally publishes each project with `npm publish` when `--publish` is passed.
 *
 * Usage: arpadroid-release [--version=1.2.0] [--major|--minor|--patch] [--only=forms,ui] [--from=ui]
 * [--skip-prepublish] [--publish] [--dry-run].
 */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';
import { hideBin } from 'yargs/helpers';
import yargs from 'yargs';
import { log } from '@arpadroid/logger';
import { DEPENDENCY_SORT } from '../src/project/helpers/build/projectBuild.helper.mjs';

const argv = /** @type {Record<string, any>} */ (yargs(hideBin(process.argv)).argv);
const __dirname = dirname(fileURLToPath(import.meta.url));
const versionScript = join(__dirname, 'version-project.mjs');
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

const dryRun = Boolean(argv.dryRun);
const skipPrepublish = Boolean(argv.skipPrepublish);
const shouldPublish = Boolean(argv.publish);
const only = typeof argv.only === 'string' ? argv.only.split(',').map(name => name.trim()) : undefined;
const from = typeof argv.from === 'string' ? argv.from.trim() : undefined;
const bumpType = argv.major ? 'major' : argv.patch ? 'patch' : 'minor';
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/**
 * Discovers all local @arpadroid/* sibling projects next to this one.
 * @param {string} projectsRoot
 * @returns {{ name: string, path: string, version: string }[]}
 */
function discoverProjects(projectsRoot) {
    const projects = [];
    for (const entry of readdirSync(projectsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const pkgPath = join(projectsRoot, entry.name, 'package.json');
        if (!existsSync(pkgPath)) continue;
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
        if (!pkg.name?.startsWith('@arpadroid/')) continue;
        projects.push({
            name: pkg.name.replace('@arpadroid/', ''),
            path: realpathSync(join(projectsRoot, entry.name)),
            version: pkg.version
        });
    }
    return projects;
}

/**
 * Sorts discovered projects by build/release priority, appending any not in the known order.
 * @param {{ name: string }[]} projects
 * @returns {typeof projects}
 */
function sortProjects(projects) {
    const byName = new Map(projects.map(project => [project.name, project]));
    const sorted = DEPENDENCY_SORT.filter(name => byName.has(name)).map(name => byName.get(name));
    const remaining = projects.filter(project => !DEPENDENCY_SORT.includes(project.name));
    return [...sorted, ...remaining];
}

/**
 * Runs a command in a project directory, exiting the process on failure.
 * @param {string} cwd
 * @param {string} command
 * @param {string[]} args
 * @throws {Error} If the child process could not be spawned.
 */
function run(cwd, command, args) {
    if (dryRun) {
        log.info(`[dry-run] ${command} ${args.join(' ')} (in ${cwd})`);
        return;
    }
    const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}

/**
 * Discovers, sorts, and releases the target projects in dependency order.
 * @returns {Promise<void>}
 */
async function main() {
    const projectsRoot = resolve(process.cwd(), '..');
    let projects = sortProjects(discoverProjects(projectsRoot));

    if (only) {
        projects = projects.filter(project => only.includes(project.name));
    }
    if (from) {
        const index = projects.findIndex(project => project.name === from);
        if (index === -1) {
            log.error(`--from project "${from}" was not found among discovered projects.`);
            process.exit(1);
        }
        projects = projects.slice(index);
    }
    if (!projects.length) {
        log.error('No projects to release.');
        process.exit(1);
    }

    const baseline = projects.reduce((max, project) => (project.version > max ? project.version : max), '0.0.0');
    if (argv.version && !SEMVER_RE.test(argv.version)) {
        log.error(`Invalid --version: ${argv.version}`);
        process.exit(1);
    }
    const newVersion = argv.version || bumpVersion(baseline, bumpType);

    log.arpadroid('release');
    log.info(
        `Releasing ${projects.length} project(s) at version ${newVersion}: ${projects
            .map(project => project.name)
            .join(', ')}`
    );

    for (const project of projects) {
        log.task(project.name, `releasing ${project.version} → ${newVersion}`, { icon: '🚀' })?.();

        run(project.path, 'node', [versionScript, `--version=${newVersion}`, ...(dryRun ? ['--dry-run'] : [])]);

        if (!skipPrepublish) {
            run(project.path, npmCommand, ['run', 'prepublishOnly']);
        }
        if (shouldPublish) {
            run(project.path, npmCommand, ['publish']);
        }
    }

    log.success(`Release ${newVersion} complete for: ${projects.map(project => project.name).join(', ')}`);
}

/**
 * Bumps a semver version string.
 * @param {string} version
 * @param {'major' | 'minor' | 'patch'} type
 * @returns {string}
 * @throws {Error} If the version is not a plain semver string.
 */
function bumpVersion(version, type) {
    const match = version.match(SEMVER_RE);
    if (!match) throw new Error(`Cannot bump non-semver version: ${version}`);
    let [major, minor, patch] = match.slice(1).map(Number);
    if (type === 'major') {
        major += 1;
        minor = 0;
        patch = 0;
    } else if (type === 'patch') {
        patch += 1;
    } else {
        minor += 1;
        patch = 0;
    }
    return `${major}.${minor}.${patch}`;
}

await main();
