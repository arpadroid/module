import { getFileConfig } from '../helpers/build/projectBuild.helper.mjs';
import { getStorybookConfigPath } from '../helpers/storybook/projectStorybook.helper.js';
import Project from '../project.mjs';
import { spyOn } from 'jest-mock';
import { describe, expect, beforeEach, afterEach, test } from '@jest/globals';
describe('Bad Project Instance', () => {
    /** @type {Project}*/
    let project;
    /** @type {ReturnType<typeof spyOn>} */
    let errSpy;
    /** @type {ReturnType<typeof spyOn>} */
    let warnSpy;
    beforeEach(() => {
        errSpy = spyOn(console, 'error').mockImplementation(() => {});
        warnSpy = spyOn(console, 'warn').mockImplementation(() => {});

        project = new Project('non-existent', {});
    });

    test('getStorybookConfigPath returns the default configuration', async () => {
        await project?.promise.catch(async () => {
            const configPath = getStorybookConfigPath(project);
            expect(configPath).toBe(project.getModulePath() + '/.storybook');
        });
    });

    test('getPath returns undefined if no path is found or provided', async () => {
        await project?.promise.catch(() => {
            expect(project?.getPath()).toBeUndefined();
        });
    });

    test('validate returns false for non-existent project path', async () => {
        await project?.promise.catch(() => {
            expect(project?.validate()).not.toBe(true);
        });
    });
    test('getFileConfig throws error and returns empty object when no config file exists', async () => {
        await project?.promise.catch(() => {});
        const cfg = await getFileConfig(project);
        expect(cfg).toEqual({});
        expect(errSpy).toHaveBeenCalledWith(
            expect.stringContaining('Could not determine path for project non-existent'),
            expect.objectContaining({ name: 'non-existent', locations: expect.any(Array) })
        );
        expect(errSpy).toHaveBeenCalledWith(
            expect.stringContaining('Project non-existent does not exist'),
            undefined
        );
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining('Could not find configuration file'),
            expect.any(Array)
        );
    });

    afterEach(() => {
        errSpy.mockRestore();
        warnSpy.mockRestore();
    });
});
