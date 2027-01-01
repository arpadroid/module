/**
 * Storybook main configuration for Vite-based Web Components projects.
 * This configuration is shared across all @arpadroid projects.
 */
import type { UserConfig as ViteConfig } from 'vite';
import type { StorybookConfig } from '@storybook/web-components-vite';
import viteConfig from '../viteFinal.js';
import { mergeObjects } from '@arpadroid/tools-iso';
import { previewConfigPlugin, customElementsPlugin, getStories, getAddons } from './main.helper.js';
import { previewBody, injectAliases } from './main.helper.js';
import { getMainConfig, getPreviewConfigFile, getStaticDirs, previewHead } from './main.helper.js';
import { refreshPlugin } from '../vite/plugins/refreshPlugin.js';
import { addons } from 'storybook/manager-api';
import { themes } from 'storybook/theming';

addons.setConfig({
    theme: themes.dark
});

const defaultConfig: StorybookConfig = {
    addons: getAddons(),

    framework: {
        name: '@storybook/web-components-vite',
        options: {}
    },
    storySorts: [
        {
            method: 'configure',
            includeNames: true,
            order: [
                'Docs',
                [
                    'Readme',
                    'Core',
                    'Components',
                    'Framework',
                    'Module',
                    'Tools node',
                    'Tools iso',
                    'Tools',
                    'Style bun',
                    'Signals',
                    'Services',
                    'Resources',
                    'Context',
                    'Logger'
                ],
                'i18n',
                ['README', 'i18nText', '*'],
                'UI',
                ['README', 'Core', 'Components', '*'],
                'Messages',
                'Navigation',
                ['README', 'Nav Link', 'Nav List', 'Nav Button', 'Icon Menu', 'Nav Menu', 'Side Nav'],
                'Lists',
                ['README', 'Content Driven', 'DataDriven', 'List Item', 'Empty List', '*'],
                'List Manager',
                ['README', 'Lists', 'Item', 'Controls', '*'],
                'Gallery',
                ['README', 'Gallery', 'Controls', 'Components', '*'],
                'Forms',
                ['README', 'Form', 'Field', 'Fields', '*'],
                'Application'
            ]
        }
    ],

    features: {
        docgenServer: false,
        highlight: false // This is a rendering performance bottleneck if enabled, not worth the pain.
    },
    previewBody,
    previewHead,
    staticDirs: getStaticDirs(),
    stories: getStories(),
    viteFinal: async (config: ViteConfig = {}): Promise<ViteConfig> => {
        const cfg = mergeObjects(config, viteConfig, { mergeArrays: true });
        const configFile = getPreviewConfigFile();
        cfg.plugins.push(previewConfigPlugin(configFile));
        cfg.plugins.push(customElementsPlugin());
        cfg.plugins.push(refreshPlugin());
        injectAliases(cfg);
        return cfg;
    }
};

const config = mergeObjects(defaultConfig, await getMainConfig(), {
    mergeArrays: true
});

export { getDocumentationStoryPaths, getReadmeStoryPath } from './main.helper.js';
export default config;
