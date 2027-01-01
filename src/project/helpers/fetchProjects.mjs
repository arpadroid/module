import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { getAllDependencies } from './build/projectBuild.helper.mjs';
// import Project from '../project.mjs';

/**
 * Fetches Git changes for a project and its local Arpadroid dependencies.
 * @param {import('../project.mjs').default} project
 * @param {{
 *   dryRun?: boolean,
 *   pull?: boolean,
 *   include?: string[],
 *   runGit?: (command: string, args: string[], options: import('node:child_process').SpawnSyncOptions) => import('node:child_process').SpawnSyncReturns<string>
 * }} [options]
 * @returns {Promise<{ fetched: string[], skipped: string[], failed: string[] }>}
 */
export async function fetchProjects(project, options = {}) {
    const { dryRun = false, pull = false, include = [], runGit = spawnSync } = options;
    await project.promise;
    await project.getBuildConfig();
    const dependencies = await getAllDependencies(project, { sort: [] });
    const projects = [project, ...dependencies.map(dependency => dependency.project).filter(Boolean)];
    const includedNames = new Set(include.map(name => name.replace('@arpadroid/', '')));
    const visitedPaths = new Set();
    const result = { fetched: [], skipped: [], failed: [] };

    for (const dependencyProject of projects) {
        if (!dependencyProject?.path) continue;
        if (includedNames.size && !includedNames.has(dependencyProject.name)) continue;
        if (visitedPaths.has(dependencyProject.path)) continue;
        visitedPaths.add(dependencyProject.path);

        if (!existsSync(join(dependencyProject.path, '.git'))) {
            // result.skipped.push(dependencyProject.name);
            continue;
        }

        const commands = [['fetch', '--all', '--prune']];
        pull && commands.push(['pull', '--ff-only']);
        // let failed = false;
        for (const args of commands) {
            console.log(`@arpadroid/${dependencyProject.name}: git ${args.join(' ')}`);
            if (dryRun) continue;
            const commandResult = runGit('git', args, {
                cwd: dependencyProject.path,
                stdio: 'inherit',
                encoding: 'utf8'
            });
            if (commandResult.error || commandResult.status !== 0) {
                // failed = true;
                break;
            }
        }
        // result[failed ? 'failed' : 'fetched'].push(dependencyProject.name);
    }

    return result;
}

// cd "$HOME/Code"

// for repo in */; do
//     echo "$repo:"
//     cd "$repo"
//     git fetch
//     git status
//     cd ..
// done
