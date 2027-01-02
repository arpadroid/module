/* eslint-disable security/detect-non-literal-fs-filename */
import { spyOn } from 'jest-mock';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

import Project from '../../project.mjs';
import { TEST_PROJECT_PATH } from '../../tests/projectTest.util.mjs';
import {
    closeStorybook,
    getStorybookCmd,
    getStorybookConfigPath,
    runStorybook
} from './projectStorybook.helper.js';
import { getReadmeStoryPath, previewHead } from '../../../storybook/main/main.helper.js';
import { describe, expect, beforeAll, test, jest } from '@jest/globals';
describe('Project Storybook Helper', () => {
    /** @type {Project} */
    let project;

    beforeAll(async () => {
        project = new Project('test-project', {
            path: TEST_PROJECT_PATH
        });
        await project.promise;
    });

    test('getStorybookConfigPath returns correct path when .storybook exists', () => {
        const configPath = getStorybookConfigPath(project);
        // The test project does not have .storybook, so it should return the module path
        expect(configPath).toBe(`${project.path}/.storybook`);
    });

    test('throws warning when no storybook config found', async () => {
        const errorSpy = spyOn(console, 'error').mockImplementation(() => {});
        const fakeProject = new Project('fake-project', {
            path: '/non/existent/path'
        });

        await fakeProject.promise.catch(() => {
            const calls = errorSpy.mock.calls;
            expect(calls[0][0]).toContain('Could not determine path for project fake-project');
            expect(calls[1][0]).toContain('Project fake-project does not exist');
        });
    });

    test('Returns the expected storybook command string', () => {
        const cmd = getStorybookCmd(project, 5000);
        expect(cmd.includes('5000')).toBe(true);
        expect(cmd.includes(project.path || '')).toBe(true);
        expect(cmd.includes('--host localhost')).toBe(true);
        expect(cmd.endsWith(' --open')).toBe(true);
        expect(getStorybookCmd(project, 5000, false).includes(' --open')).toBe(false);
    });

    test('serves the preview bundle through Vite in development and statically in production', async () => {
        const development = /** @type {any} */ ({ configType: 'DEVELOPMENT' });
        const production = /** @type {any} */ ({ configType: 'PRODUCTION' });
        expect(await previewHead('', development, project)).toContain(
            `src="/@fs/${project.path}/dist/arpadroid-test-project.js"`
        );
        expect(await previewHead('', production, project)).toContain('src="/arpadroid-test-project.js"');
    });

    test('groups the README under docs when configured stories are linked dependencies', () => {
        const outputRoot = mkdtempSync(join(tmpdir(), 'storybook-readme-'));
        const originalBuildConfig = project.buildConfig;
        const projectPath = project.path;
        expect(projectPath).toBeDefined();
        if (!projectPath) return;
        project.buildConfig = {
            storybook: {
                stories: [join(projectPath, 'node_modules/@arpadroid/ui')]
            }
        };
        try {
            const path = getReadmeStoryPath(project, outputRoot);
            expect(path).toBeDefined();
            if (!path) return;
            expect(readFileSync(path, 'utf8')).toContain('title="Docs/Test project"');
        } finally {
            project.buildConfig = originalBuildConfig;
            rmSync(outputRoot, { recursive: true, force: true });
        }
    });

    test('Calls runStorybook without a port and does not execute', async () => {
        const result = await runStorybook(project, { slim: false });
        expect(result).toBe(false);
    });

    test('closes owned Storybook source watchers and timers', async () => {
        const close = jest.fn(() => Promise.resolve());
        const fakeProject = /** @type {any} */ ({
            name: 'watch-cleanup',
            storybookSourceWatcher: { close },
            storybookDebounceTimer: setTimeout(() => {}, 10000)
        });

        await closeStorybook(fakeProject);

        expect(close).toHaveBeenCalledTimes(1);
        expect(fakeProject.storybookSourceWatcher).toBeUndefined();
        expect(fakeProject.storybookDebounceTimer).toBeUndefined();
    });
});
