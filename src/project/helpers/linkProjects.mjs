/* eslint-disable security/detect-non-literal-fs-filename */
import { realpathSync, unlinkSync, rmSync, symlinkSync, lstatSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { getProject } from '../projectStore.mjs';
import { getAllDependencies } from '../../index.js';
import { existsSync } from 'fs';
import { log } from '@arpadroid/logger';

/**
 * Links local Arpadroid dependencies.
 * @param {{ showLogs?: boolean }} options
 * @returns {Promise<boolean | undefined>} True if linking succeeded.
 */
export async function linkProjects(options = {}) {
    const { showLogs = true } = options;
    const proj = getProject();
    if (!proj) return;
    const projects = proj && (await getAllDependencies(proj));

    if (showLogs) {
        log.task('', 'Linking projects', { icon: '🔗' });
    }

    for (const { path: linkPath, project: dep, name } of projects) {
        let depPath = dep?.getPath();
        if (!depPath) continue;
        if (depPath.includes('/node_modules/')) {
            depPath = depPath.replace(
                proj.getPath() + '/node_modules/@arpadroid',
                join(dirname(proj?.getPath() || ''))
            );
        }
        if (!existsSync(depPath)) continue;
        if (realpathSync(linkPath) === depPath) continue;
        const isLink = lstatSync(linkPath).isSymbolicLink();
        const isDirectory = lstatSync(linkPath).isDirectory();

        if (isDirectory) {
            rmSync(linkPath, { recursive: true });
        } else if (isLink) {
            unlinkSync(linkPath);
        }
        symlinkSync(depPath, linkPath, 'dir');
        if (showLogs) log.task('@arpadroid/' + name, 'linked', { icon: '🔗' });
    }

    return true;
}
