#!/usr/bin/env node
/* eslint-disable security/detect-non-literal-fs-filename */
import { getProject } from '../src/project/projectStore.mjs';
import { getDependencies } from '../src/project/helpers/build/projectBuild.helper.mjs';
import { log } from '@arpadroid/logger';
import { spawnSync } from 'child_process';
import { realpathSync } from 'fs';

const dryRun = process.argv.includes('--dry-run');
const framework = getProject(undefined, undefined, { throwError: true });
await framework.promise;
await framework.getBuildConfig();

const dependencies = getDependencies(framework);
const projects = dependencies.map(dependency => ({
    name: dependency.name,
    path: realpathSync(dependency.path)
}));

log.info(`Installing projects: ${projects.map(project => project.name).join(', ')}`);
if (dryRun) process.exit(0);

for (const project of projects) {
    const result = spawnSync('npm', ['install', '--include=peer'], {
        cwd: project.path,
        stdio: 'inherit'
    });
    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status || 1);
}

