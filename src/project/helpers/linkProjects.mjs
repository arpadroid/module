/* eslint-disable security/detect-non-literal-fs-filename */
import { realpathSync, unlinkSync, rmSync, symlinkSync, lstatSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { getProject } from '../projectStore.mjs';
import { getAllDependencies, Project } from '../../index.js';
import { existsSync } from 'fs';
import { log } from '@arpadroid/logger';

/**
 * @param {Project} proj
 * @param {string} depName
 * @returns {string}
 */
export function getLinkPath(proj, depName) {
    return join(proj?.getPath() || process.cwd(), 'node_modules', '@arpadroid', depName);
}

/**
 * @param {Project} project
 * @param {Project} dep
 * @returns {string}
 */
export function getLocalDepPath(project, dep) {
    let depPath = dep?.getPath() || '';
    if (depPath.includes('/node_modules/')) {
        const realPath =
            project.name === 'test-project'
                ? realpathSync(dirname(project?.getPath() || '') + '../../../')
                : join(dirname(project?.getPath() || ''));
        depPath = depPath.replace(project.getPath() + '/node_modules/@arpadroid', realPath);
    }
    return depPath;
}

/**
 * Links local Arpadroid dependencies.
 * @param {Project | undefined} proj
 * @param {{ showLogs?: boolean }} options
 * @returns {Promise<boolean | undefined>} True if linking succeeded.
 */
export async function linkProjects(proj = getProject(), options = {}) {
    const { showLogs = true } = options;
    if (!proj) return;
    const projects = proj && (await getAllDependencies(proj));
    showLogs && log.task('', 'Linking projects', { icon: '🔗' });
    for (const { project: dep, name } of projects) {
        if (!dep) continue;
        const linkPath = getLinkPath(proj, name);
        if (existsSync(linkPath)) {
            const depPath = getLocalDepPath(proj, dep);
            const isLink = lstatSync(linkPath).isSymbolicLink();
            const isDirectory = lstatSync(linkPath).isDirectory();
            if (isDirectory) {
                rmSync(linkPath, { recursive: true });
            } else if (isLink) {
                unlinkSync(linkPath);
            }
            symlinkSync(depPath, linkPath, 'dir');
        }
    }

    return true;
}
