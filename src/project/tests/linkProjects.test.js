/* eslint-disable security/detect-non-literal-fs-filename */
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, lstatSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { linkProjects } from '../helpers/linkProjects.mjs';

describe('linkProjects', () => {
    /** @type {string} */
    let root = '';

    beforeEach(() => {
        root = mkdtempSync(join(tmpdir(), 'arpa-project-links-'));
    });

    afterEach(() => {
        rmSync(root, { recursive: true, force: true });
    });

    /**
     * Creates a temporary project.
     * @param {string} directory - Name of the fixture folder.
     * @param {Record<string, unknown>} pkg - Package metadata.
     * @returns {string} Project path.
     */
    function createProject(directory, pkg) {
        const projectPath = join(root, directory);
        mkdirSync(projectPath, { recursive: true });
        writeFileSync(join(projectPath, 'package.json'), JSON.stringify(pkg));
        return projectPath;
    }

    it('links local dependencies and their transitive dependencies idempotently', () => {
        const consumer = createProject('consumer', {
            name: '@arpadroid/consumer',
            devDependencies: { '@arpadroid/forms': '^1.0.0' }
        });
        const forms = createProject('forms', {
            name: '@arpadroid/forms',
            peerDependencies: { '@arpadroid/ui': '^1.0.0' }
        });
        const ui = createProject('ui', { name: '@arpadroid/ui' });
        const installedForms = join(consumer, 'node_modules', '@arpadroid', 'forms');
        mkdirSync(installedForms, { recursive: true });
        writeFileSync(join(installedForms, 'package.json'), JSON.stringify({ name: '@arpadroid/forms' }));

        linkProjects(consumer);
        linkProjects(consumer);

        expect(lstatSync(installedForms).isSymbolicLink()).toBe(true);
        expect(realpathSync(installedForms)).toBe(realpathSync(forms));
        expect(realpathSync(join(forms, 'node_modules', '@arpadroid', 'ui'))).toBe(realpathSync(ui));
    });

    it('leaves non-Arpadroid projects unchanged', () => {
        const consumer = createProject('consumer', { name: 'consumer' });
        createProject('forms', { name: '@arpadroid/forms' });

        expect(() => linkProjects(consumer)).not.toThrow();
        expect(() => lstatSync(join(consumer, 'node_modules'))).toThrow();
    });
});
