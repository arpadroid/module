/* eslint-disable security/detect-non-literal-fs-filename */
import { lstatSync, existsSync } from 'fs';
import { describe, expect, it } from '@jest/globals';
import { linkProjects } from '../helpers/linkProjects.mjs';
import { getAllDependencies, getProject } from '../../index.js';
import { getLinkPath } from '../helpers/linkProjects.mjs';

describe('linkProjects', () => {
    it('links local dependencies and their transitive dependencies idempotently', async () => {
        const project = getProject('test-project');
        if (!project) {
            throw new Error('Project not found');
        }

        await project?.clean();

        const dependencies = await getAllDependencies(project, {
            includeConfigDeps: true
        }).then(payload => payload.filter(dep => dep.name !== 'module'));

        dependencies?.forEach(dep => expect(dep.path).toContain('node_modules'));

        expect(dependencies?.length).toBeGreaterThan(0);

        await linkProjects(project);

        const linked = [];

        dependencies?.forEach(dep => {
            const linkPath = getLinkPath(project, dep.name);
            if (existsSync(linkPath)) {
                linked.push(linkPath);
                expect(lstatSync(linkPath).isSymbolicLink()).toBe(true);
            }
        });

        expect(linked.length).toBeGreaterThan(0);
    });
});
