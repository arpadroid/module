#!/usr/bin/env node
/**
 * @typedef {import('../src/project/helpers/projectBuilder.types').DependencyPointerType} DependencyPointerType
 */
import { getProject } from '../src/project/projectStore.mjs';
import { getAllDependencies } from '../src/project/helpers/build/projectBuild.helper.mjs';
import { spawnSync } from 'child_process';
import { log } from '@arpadroid/logger';

const dryRun = process.argv.includes('--dry-run');
const project = getProject(undefined, undefined, { throwError: true });
await project.promise;
await project.getBuildConfig();
const deps = await getAllDependencies(project);
const depNames = deps.map(dep => '@arpadroid/' + dep.project.name).join(', ');

const resolveLog = log.task(project.name, `Upgrading projects: ${depNames}`, {
    icon: '🔄',
    doneMessage: 'Upgrades completed, have a nice day! 👽'
});
if (dryRun) {
    resolveLog();
    process.exit(0);
}

for (const dependency of deps) {
    const result = spawnSync('npm', ['update', '--save'], {
        cwd: dependency.project.path,
        stdio: 'inherit'
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}

resolveLog();
