/* eslint-disable security/detect-non-literal-fs-filename */
import {
    lstatSync,
    mkdirSync,
    readFileSync,
    readdirSync,
    realpathSync,
    rmSync,
    symlinkSync,
    unlinkSync
} from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/**
 * Links local Arpadroid dependencies.
 * @param {string} [projectPath] - Consumer project path.
 * @throws {Error} If a dependency cannot be linked.
 */
export function linkProjects(projectPath = process.cwd()) {
    const consumerPath = realpathSync(projectPath);
    const consumerPackage = JSON.parse(readFileSync(join(consumerPath, 'package.json'), 'utf8'));
    if (!consumerPackage.name?.startsWith('@arpadroid/')) return;

    const projectsRoot = resolve(consumerPath, '..');
    const localProjects = new Map();
    for (const entry of readdirSync(projectsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const localPath = join(projectsRoot, entry.name);
        try {
            const projectPackage = JSON.parse(readFileSync(join(localPath, 'package.json'), 'utf8'));
            if (projectPackage.name?.startsWith('@arpadroid/')) {
                localProjects.set(projectPackage.name, {
                    path: realpathSync(localPath),
                    package: projectPackage
                });
            }
        } catch (error) {
            if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'ENOENT') {
                throw error;
            }
        }
    }

    const projectsToLink = new Map();
    /**
     * @param {string} projectName
     * @param {{ path: string, package: any }} project
     */
    const visitProject = (projectName, project) => {
        if (projectsToLink.has(projectName)) return;
        projectsToLink.set(projectName, project);
        const dependencies = {
            ...project.package.dependencies,
            ...project.package.devDependencies,
            ...project.package.peerDependencies
        };
        for (const dependencyName of Object.keys(dependencies)) {
            const dependency = localProjects.get(dependencyName);
            dependency && visitProject(dependencyName, dependency);
        }
    };
    visitProject(consumerPackage.name, { path: consumerPath, package: consumerPackage });

    for (const [, project] of projectsToLink) {
        const dependencies = {
            ...project.package.dependencies,
            ...project.package.devDependencies,
            ...project.package.peerDependencies
        };
        for (const dependencyName of Object.keys(dependencies)) {
            const target = localProjects.get(dependencyName);
            if (!target) continue;

            const linkPath = join(project.path, 'node_modules', '@arpadroid', dependencyName.slice(11));
            mkdirSync(dirname(linkPath), { recursive: true });
            let current;
            try {
                current = lstatSync(linkPath);
            } catch (error) {
                if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== 'ENOENT') {
                    throw error;
                }
            }

            if (current?.isSymbolicLink()) {
                try {
                    if (realpathSync(linkPath) === target.path) continue;
                } catch {
                    // Replace a broken package link with the local project.
                }
                unlinkSync(linkPath);
            } else if (current?.isDirectory()) {
                const installedPackage = JSON.parse(readFileSync(join(linkPath, 'package.json'), 'utf8'));
                if (installedPackage.name !== dependencyName) {
                    throw new Error(`Refusing to replace unrelated directory: ${linkPath}`);
                }
                rmSync(linkPath, { recursive: true });
            } else if (current) {
                throw new Error(`Refusing to replace non-directory dependency: ${linkPath}`);
            }

            symlinkSync(relative(dirname(linkPath), target.path), linkPath, 'dir');
        }
    }
}
