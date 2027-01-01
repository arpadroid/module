/**
 * @typedef {import('vitest/config').TestUserConfig['browser']} BrowserConfigOptions
 * @typedef {import('vitest/node').TestProject} VitestTestProject
 */
import { defineConfig } from 'vitest/config';
import { dirname, join, sep } from 'path';
import { playwright } from '@vitest/browser-playwright';
import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import { getProject } from '../project/projectStore.mjs';
import { getStorybookCmd, getStorybookPort } from '../project/helpers/storybook/projectStorybook.helper.js';
import { getStorybookConfigPath } from '../project/helpers/storybook/projectStorybook.helper.js';
import { getSetupFilePathAliases } from './main/main.helper.js';
import { getBrowsersConfig } from './vitest.helper.js';
import { getAlias, modulesRoot } from './main/mainResolutions.js';

const project = /** @type {import('../project/project.mjs').default} */ (getProject());
const configDir = getStorybookConfigPath(project);
const moduleRoot = project.getModulePath() || '';
const projectPath = project.path || process.cwd();
const localWorkspaceRoot = dirname(moduleRoot);
const usesLocalModule = projectPath.startsWith(`${localWorkspaceRoot}${sep}`);
const port = await getStorybookPort(project);
const setupFileAliases = getSetupFilePathAliases();
const moduleRootPlugin = /** @type {any} */ ({
    name: 'arpadroid-storybook-module-root',
    enforce: 'post',
    config() {
        return {
            root: projectPath,
            server: {
                fs: {
                    allow: [projectPath, moduleRoot, localWorkspaceRoot]
                }
            }
        };
    },
    /** @param {{ project: VitestTestProject, vitest: import('vitest/node').Vitest }} context */
    configureVitest({ project: vitestProject, vitest }) {
        vitestProject.config.setupFiles = vitestProject.config.setupFiles.map(
            file =>
                setupFileAliases.find(({ find }) => typeof find !== 'string' && find.test(file))
                    ?.replacement || file
        );
        const watchRoot = usesLocalModule ? localWorkspaceRoot : vitestProject.config.root;
        vitest.vite.watcher.add(watchRoot);
    }
});
const aliases = /** @type {import('vite').Alias[]} */ ([
    getAlias('react'),
    getAlias('react/jsx-dev-runtime'),
    getAlias('react-dom'),
    getAlias('react-dom/client'),
    getAlias('react/jsx-runtime'),
    {
        find: '@vitest/coverage-v8',
        replacement: join(modulesRoot, '@vitest', 'coverage-v8', 'dist')
    }
]);

/** @type {import('vitest/config').UserProjectConfigExport} */
const config = {
    test: {
        globals: true,
        testTimeout: 10_000,
        projects: [
            {
                extends: true,
                plugins: [
                    moduleRootPlugin,
                    storybookTest({
                        storybookUrl: `http://127.0.0.1:${port}`,
                        configDir,
                        storybookScript: getStorybookCmd(project, port, false) + ' --ci'
                    })
                ],
                test: {
                    environment: 'jsdom',
                    name: 'storybook',
                    exclude: ['**/node_modules/**', '**/dist/**', '**/storybook-static/**'],
                    dir: join(projectPath, 'src'),
                    browser: {
                        enabled: true,
                        headless: true,
                        provider: playwright({}),
                        // @ts-ignore
                        instances: getBrowsersConfig(project)
                    }
                }
            }
        ]
    },
    resolve: {
        alias: aliases
    }
};
export default defineConfig(config);
