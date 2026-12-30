#!/usr/bin/env node
/* eslint-disable security/detect-non-literal-fs-filename */
/**
 * Bumps the version of the project in the current working directory, syncing `@arpadroid/*`
 * dependency ranges and best-effort README.md version references to match.
 * Usage: arpadroid-version [--version=1.2.0] [--major|--minor|--patch] [--dry-run].
 */
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { hideBin } from 'yargs/helpers';
import yargs from 'yargs';
import { log } from '@arpadroid/logger';

const argv = /** @type {Record<string, any>} */ (yargs(hideBin(process.argv)).argv);
const cwd = process.cwd();
const dryRun = Boolean(argv.dryRun);
const SEMVER_RE = /^(\d+)\.(\d+)\.(\d+)$/;

/**
 * Bumps a semver version string.
 * @param {string} version
 * @param {'major' | 'minor' | 'patch'} type
 * @returns {string}
 * @throws {Error} If the version is not a plain semver string.
 */
export function bumpVersion(version, type = 'minor') {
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

/**
 * Replaces the semver portion of a dependency range, preserving its operator (^, ~ or exact).
 * @param {string} range
 * @param {string} newVersion
 * @returns {string}
 */
export function replaceRangeVersion(range, newVersion) {
    const match = range.match(/^([\^~]?)\d+\.\d+\.\d+/);
    if (!match) return range;
    return `${match[1]}${newVersion}`;
}

/**
 * Syncs `@arpadroid/*` dependency ranges in a package.json object to the given version.
 * @param {Record<string, any>} pkg
 * @param {string} newVersion
 * @returns {string[]} Names of dependencies that were updated.
 */
export function syncArpadroidDeps(pkg, newVersion) {
    const updated = [];
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
        const deps = pkg[field];
        if (!deps) continue;
        for (const name of Object.keys(deps)) {
            if (!name.startsWith('@arpadroid/')) continue;
            const next = replaceRangeVersion(deps[name], newVersion);
            if (next !== deps[name]) {
                deps[name] = next;
                updated.push(name);
            }
        }
    }
    return updated;
}

/**
 * Best-effort replace of old version references in README.md (e.g. `@arpadroid/name@1.2.0` snippets).
 * @param {string} readmePath
 * @param {string} pkgName
 * @param {string} oldVersion
 * @param {string} newVersion
 * @returns {boolean} Whether the file was changed.
 */
export function updateReadmeVersion(readmePath, pkgName, oldVersion, newVersion) {
    if (!existsSync(readmePath)) return false;
    const original = readFileSync(readmePath, 'utf8');
    const escapedOld = oldVersion.replace(/\./g, '\\.');
    const escapedName = pkgName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // eslint-disable-next-line security/detect-non-literal-regexp -- name/version are escaped above
    const pattern = new RegExp(`(${escapedName}@)${escapedOld}\\b`, 'g');
    const updated = original.replace(pattern, `$1${newVersion}`);
    if (updated === original) return false;
    if (!dryRun) writeFileSync(readmePath, updated);
    return true;
}

/**
 * Reads the project's package.json, bumps its version, and writes the result.
 * @returns {Promise<void>}
 */
async function run() {
    const pkgPath = join(cwd, 'package.json');
    if (!existsSync(pkgPath)) {
        log.error(`No package.json found in ${cwd}`);
        process.exit(1);
    }
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
    const oldVersion = pkg.version;
    const bumpType = argv.major ? 'major' : argv.patch ? 'patch' : 'minor';
    const newVersion = argv.version || bumpVersion(oldVersion, bumpType);

    if (!SEMVER_RE.test(newVersion)) {
        log.error(`Invalid target version: ${newVersion}`);
        process.exit(1);
    }

    pkg.version = newVersion;
    const updatedDeps = syncArpadroidDeps(pkg, newVersion);
    const readmeChanged = updateReadmeVersion(join(cwd, 'README.md'), pkg.name, oldVersion, newVersion);

    const resolveLog = log.task(pkg.name, `${oldVersion} → ${newVersion}`, {
        icon: '🔖',
        doneMessage: `Version bumped to ${newVersion}.`
    });

    if (updatedDeps.length) {
        log.info(`Synced @arpadroid dependency versions: ${updatedDeps.join(', ')}`);
    }
    if (readmeChanged) {
        log.info('Updated version references in README.md.');
    }

    if (!dryRun) {
        writeFileSync(pkgPath, JSON.stringify(pkg, null, 4) + '\n');
    } else {
        log.info('Dry run: no files were written.');
    }
    resolveLog?.();
}

await run();
