/* eslint-disable security/detect-non-literal-fs-filename */
/**
 * @typedef {import('vite').UserConfig} ViteConfig
 * @typedef {import('storybook/internal/types').Options} Options
 */

import Project from '../../project/project.mjs';
import { existsSync, globSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'fs';
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'path';
import { getProject } from '../../project/projectStore.mjs';
import { getStories as getProjectStories, getStoryPatterns } from '../../project/helpers/storybook/projectStorybook.helper.js';
import { log } from '@arpadroid/logger';
import { getAliasResolutions, modulesRoot } from './mainResolutions.js';
import { ucFirst } from '@arpadroid/tools-iso';

const cwd = process.cwd();
const html = String.raw;
const addonsRoot = resolve(modulesRoot, '@storybook');

/**
 * Gets the static directories for Storybook.
 * @returns {string[]} Array of static directory paths.
 */
export function getStaticDirs() {
    const dirs = [
        join(cwd, 'dist'),
        join(cwd, 'src'),
        join(cwd, 'assets'),
        join(cwd, 'storybook', 'decorators')
    ];
    return dirs.filter(dir => existsSync(dir));
}

/**
 * Asynchronously loads the main Storybook configuration if it exists.
 * @returns {Promise<Record<string, unknown>>} The main configuration object.
 */
export async function getMainConfig() {
    const base = resolve(cwd, 'src', 'storybook', 'main');
    const path = ['.tsx', '.ts', '.jsx', '.js'].map(ext => base + ext).find(existsSync);
    if (path) {
        let module = await import(`file://${path}`);
        module = module.default || module || {};
        if (module instanceof Promise) {
            module = await module;
        }
        return module;
    }
    return {};
}

/**
 * Asynchronously loads the preview Storybook configuration if it exists.
 * @returns {string | undefined} The preview configuration object.
 */
export function getPreviewConfigFile() {
    const base = resolve(cwd, 'src', 'storybook', 'preview');
    return ['.tsx', '.ts', '.jsx', '.js'].map(ext => base + ext).find(existsSync);
}

/**
 * Creates a Vite plugin that provides a virtual module for the preview configuration.
 * @param {string | undefined} previewPath - Path to the preview.js file.
 * @returns {import('vite').Plugin} Vite plugin.
 */
export function previewConfigPlugin(previewPath) {
    const virtualModuleId = 'virtual:preview-config';
    const resolvedVirtualModuleId = '\0' + virtualModuleId;

    let moduleCode = 'export default {};';
    if (typeof previewPath === 'string' && previewPath) {
        const template = readFileSync(
            resolve(import.meta.dirname, '../preview/preview-template.js'),
            'utf-8'
        );
        moduleCode = template.replaceAll('__PREVIEW_PATH__', previewPath);
    }

    return {
        name: 'preview-config',
        resolveId(id) {
            if (id === virtualModuleId) return resolvedVirtualModuleId;
        },
        load: id => {
            if (id === resolvedVirtualModuleId) return moduleCode;
        }
    };
}

/**
 * Creates a Vite plugin that provides a virtual module for the custom elements manifest.
 * If a custom-elements.json exists in the project root, it is served as a virtual module.
 * @returns {import('vite').Plugin} Vite plugin.
 */
export function customElementsPlugin() {
    const virtualModuleId = 'virtual:custom-elements-manifest';
    const resolvedVirtualModuleId = '\0' + virtualModuleId;
    const cemPath = join(cwd, 'custom-elements.json');

    return {
        name: 'custom-elements-manifest',
        resolveId(id) {
            if (id === virtualModuleId) return resolvedVirtualModuleId;
        },
        load(id) {
            if (id !== resolvedVirtualModuleId) {
                return;
            }
            if (!existsSync(cemPath)) {
                return 'export default undefined;';
            }
            const json = readFileSync(cemPath, 'utf-8');
            return `export default ${json};`;
        },
        configureServer(server) {
            server.watcher.add(cemPath);
            const reload = () => {
                const mod = server.moduleGraph.getModuleById(resolvedVirtualModuleId);
                if (mod) server.moduleGraph.invalidateModule(mod);
                server.ws.send({ type: 'full-reload' });
            };
            server.watcher.on('change', filePath => filePath === cemPath && reload());
            server.watcher.on('add', filePath => filePath === cemPath && reload());
        }
    };
}

/**
 * Generates a docs-only MDX story for a Markdown document.
 * @param {Project | undefined} project
 * @param {string} outputRoot
 * @param {string} [documentPath]
 * @returns {string | undefined}
 */
export function getReadmeStoryPath(project = getProject(), outputRoot = cwd, documentPath) {
    if (!project?.path) return undefined;
    documentPath ||= join(project.path, 'README.md');
    if (!existsSync(documentPath)) return undefined;

    const isReadme = basename(documentPath).toLowerCase() === 'readme.md';
    const name = isReadme ? 'README' : ucFirst(basename(documentPath, extname(documentPath)));
    const id = relative(project.path, documentPath)
        .replace(/\.mdx?$/i, '')
        .replace(/[^a-z0-9]+/gi, '-');
    const packageNames = /** @type {Record<string, string>} */ ({ ui: 'UI', i18n: 'i18n' });
    const packageName = packageNames[project.name] || ucFirst(project.name.replace(/-/g, ' '));
    const projectRoot = realpathSync(project.path);
    const hasStories = getProjectStories(project).some(storyPath => {
        const relativePath = relative(projectRoot, realpathSync(storyPath));
        return (
            relativePath !== '' &&
            relativePath !== '..' &&
            !relativePath.startsWith(`..${sep}`) &&
            !isAbsolute(relativePath)
        );
    });
    const hasDocs = globSync('docs/**/*.{md,mdx}', { cwd: project.path }).length > 0;
    const root = hasStories ? packageName : `Docs/${packageName}`;
    const title = hasStories && !isReadme ? `${root}/Docs/${name}` : `${root}/${name}`;

    const outputDir = join(outputRoot, '.tmp', 'storybook-readmes');
    const outputPath = join(outputDir, `${isReadme ? project.name : `${project.name}-${id}`}.mdx`);
    let documentImport = relative(outputDir, documentPath).replaceAll('\\', '/');
    if (!documentImport.startsWith('.')) documentImport = `./${documentImport}`;
    const content = readFileSync(resolve(import.meta.dirname, 'readme.template.mdx'), 'utf8')
        .replaceAll('__README_IMPORT__', JSON.stringify(`${documentImport}?raw`))
        .replaceAll('__README_ID__', JSON.stringify(`${project.name}-${id}`))
        .replaceAll('__README_TITLE__', JSON.stringify(!hasStories && !hasDocs ? root : title));

    mkdirSync(outputDir, { recursive: true });
    if (!existsSync(outputPath) || readFileSync(outputPath, 'utf8') !== content)
        writeFileSync(outputPath, content);
    return outputPath;
}

/**
 * Generates docs-only MDX stories for a project's Markdown documents.
 * @param {Project | undefined} project
 * @param {string} outputRoot
 * @returns {string[]}
 */
export function getDocumentationStoryPaths(project = getProject(), outputRoot = cwd) {
    if (!project?.path) return [];
    const projectPath = project.path;
    const paths = [
        join(projectPath, 'README.md'),
        ...globSync('docs/**/*.{md,mdx}', { cwd: projectPath }).map(path => join(projectPath, path))
    ];
    return /** @type {string[]} */ (
        paths.map(path => getReadmeStoryPath(project, outputRoot, path)).filter(Boolean)
    );
}

/**
 * Converts absolute story patterns to relative patterns based on the project path.
 * @param {Project | undefined} project
 * @returns {string[]} An array of relative glob patterns for Storybook stories.
 */
export function getStories(project = getProject()) {
    if (!project) {
        log.error('getConfigStoryPatterns: Project not found', project);
        return [];
    }
    const path = project.path || '';
    const patterns = getStoryPatterns(project);
    patterns.push(...getDocumentationStoryPaths(project));
    const rv = patterns.map(pattern => {
        if (pattern.startsWith(path)) {
            pattern = pattern.replace(path + '/', '');
        }
        if (pattern.startsWith('./')) {
            pattern = pattern.substring(2);
        }
        if (pattern.startsWith(cwd)) {
            pattern = pattern.replace(cwd + '/', '');
        }
        if (pattern.startsWith('/')) {
            pattern = pattern.substring(1);
        }
        return '../' + pattern;
    });
    if (!rv.length) {
        return ['../src/**/*.stories.{ts,tsx,js,jsx}'];
    }
    return rv;
}

/**
 * Gets the list of Storybook addons to be used in the configuration.
 * @returns {string[]} An array of paths to Storybook addons.
 */
export function getAddons() {
    return ['addon-vitest', 'addon-docs', 'addon-links', 'addon-a11y', 'addon-themes'].map(addon =>
        join(addonsRoot, addon)
    );
}

/**
 * Escapes special RegExp characters in a string.
 * @param {string} value
 * @returns {string}
 */
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Vitest resolves `test.setupFiles` on the Node side (via mlly) and falls back to `resolve(root, specifier)`
 * when the package is not installed in the consuming project — Storybook is served from the module project.
 * This produces fake absolute paths like `<projectRoot>/@storybook/addon-vitest/internal/setup-file`,
 * which the browser then imports through the Vite dev server. These aliases map those fake paths back to
 * the real files in the module project's node_modules.
 * @returns {import('vite').Alias[]}
 */
export function getSetupFilePathAliases() {
    const projectRoot = getProject()?.getPath?.() || cwd;
    const addonDist = join(modulesRoot, '@storybook', 'addon-vitest', 'dist', 'vitest-plugin');
    const setupFiles = {
        'setup-file': 'setup-file.js',
        'setup-file.browser.3': 'setup-file.browser.3.js',
        'setup-file.browser.4': 'setup-file.browser.4.js',
        'setup-file-with-project-annotations': 'setup-file-with-project-annotations.js'
    };
    return Object.entries(setupFiles).map(([name, file]) => {
        const fakePath = join(projectRoot, '@storybook', 'addon-vitest', 'internal', name);
        /**
         * The Vitest browser client appends a query string (?browserv=...) to the import id,
         * so the alias must tolerate a trailing query.
         */
        // eslint-disable-next-line security/detect-non-literal-regexp
        const find = new RegExp(`^${escapeRegExp(fakePath)}(\\?.*)?$`);
        return { find, replacement: join(addonDist, file) };
    });
}

/**
 * Sets aliases to Vite configuration for Storybook. This is used to ensure that Storybook and Vitest resolve the same modules, which is important for features like the Storybook Vitest addon.
 * @param {ViteConfig} config
 * @param {import('./mainResolutions.js').ResolutionType[]} aliases
 */
export function injectAliases(config = {}, aliases = getAliasResolutions()) {
    const { resolve = {} } = config;
    let { alias = [] } = resolve;
    config.resolve = resolve || {};
    if (!Array.isArray(alias)) {
        alias = [];
    }
    config.resolve.alias = [...alias, ...aliases, ...getSetupFilePathAliases()];
}

/**
 * Renders the content for the HTML head.
 * @param {string | undefined} head
 * @param {Options} options
 * @param {Project} [project]
 * @returns {Promise<string>}
 */
export async function previewHead(head = '', options, project = getProject()) {
    if (!(project instanceof Project)) {
        throw new Error('Invalid project instance passed to renderArpadroidHead');
    }
    await project.promise;
    const config = await project.getBuildConfig();
    const fn = config?.storybook?.previewHead;
    const bundlePath =
        options.configType === 'PRODUCTION'
            ? `/arpadroid-${project.name}.js`
            : `/@fs/${join(project.path || cwd, 'dist', `arpadroid-${project.name}.js`)}`;
    const content =
        (typeof fn === 'function' && fn(head, options, project)) ||
        html`<link rel="preload" href="/i18n/en.json" as="fetch" type="application/json" crossorigin />
            <link rel="stylesheet" href="/material-symbols/outlined.css" onerror="this.remove()" />
            <link rel="stylesheet" href="/themes/default/default.bundled.final.css" onerror="this.remove()" />
            <link
                id="mobile-styles"
                rel="stylesheet"
                href="/themes/mobile/mobile.bundled.final.css"
                disabled
                onerror="this.remove()"
            />
            <link
                id="dark-styles"
                rel="stylesheet"
                href="/themes/dark/dark.bundled.final.css"
                disabled
                onerror="this.remove()"
            />
            <script type="module" src="${bundlePath}" onerror="this.remove()"></script> `;
    return `${head || ''}${content}`;
}

/**
 * Renders the content for the HTML body.
 * @param {string | undefined} body
 * @param {Options} options
 * @param {Project} [project]
 * @returns {Promise<string>}
 */
export async function previewBody(body = '', options, project = getProject()) {
    if (!(project instanceof Project)) {
        throw new Error('Invalid project instance passed to renderArpadroidHead');
    }
    await project.promise;
    const config = await project.getBuildConfig();
    const fn = config?.storybook?.previewBody;
    const extraBody = (typeof fn === 'function' && fn(body, options, project)) || html`${body || ''}`;
    return `${body || ''}${extraBody}`;
}
