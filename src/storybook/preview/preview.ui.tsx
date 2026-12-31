/// <reference types="vite/client" />
/// <reference path="../virtual-modules.d.ts" />
import type { Preview } from '@storybook/web-components-vite';
import { themes } from 'storybook/theming';
import { mergeObjects } from '@arpadroid/tools-iso';
import {
    enhanceArgTypesFromCem,
    processCustomElementsManifest
} from '../../cem/plugins/storybook/storybook-cem-adapter.js';
import flexLayoutDecorator from '../layouts/flexLayout.jsx';
import previewConfig from 'virtual:preview-config';
import customElementsManifest from 'virtual:custom-elements-manifest';
import { usagePanelDecorator } from '../addons/usage/usage-addon.util.js';
import { renderComponent, updateCSS, updateJS } from './preview.utils.js';

processCustomElementsManifest(customElementsManifest);

globalThis.litIssuedWarnings ??= new Set();
// Suppress the warning about Lit being in dev mode, as Storybook is not intended for production use.
globalThis.litIssuedWarnings.add(
    'Lit is in dev mode. Not recommended for production! See https://lit.dev/msg/dev-mode for more information.'
);

const defaultConfig: Preview = {
    render: renderComponent,
    decorators: [usagePanelDecorator(), flexLayoutDecorator()],
    argTypesEnhancers: [enhanceArgTypesFromCem],
    parameters: {
        layout: 'centered',
        docs: {
            theme: themes.dark
        },
        options: {
            storySort: 'alphabetical-by-kind'
        },
        controls: {
            expanded: true,
            matchers: {
                color: /(background|color)$/i,
                date: /Date$/i
            }
        },
        viewport: {
            options: {
                mobileXs: { name: 'Mobile XS', styles: { width: '280px', height: '667px' } },
                mobileSm: { name: 'Mobile Small', styles: { width: '320px', height: '667px' } },
                mobile: { name: 'Mobile', styles: { width: '440px', height: '667px' } },
                mobileLarge: { name: 'Mobile Large', styles: { width: '550px', height: '907px' } },
                tablet: { name: 'Tablet', styles: { width: '768px', height: '1024px' } },
                tabletMedium: { name: 'Tablet Medium', styles: { width: '1024px', height: '1224px' } },
                desktop: { name: 'Desktop', styles: { width: '1280px', height: '800px' } }
            }
        }
    }
};

const config = mergeObjects(defaultConfig, previewConfig, { mergeArrays: true });

/**
 * Refreshes the stylesheets in the Storybook preview when a theme update is received from the Vite plugin.
 */
import.meta.hot?.on('arpadroid:css-refresh', payload => {
    updateCSS(payload);
});

/**
 * Reloads the preview iframe when the built JS bundle changes so the latest module script is executed.
 */
import.meta.hot?.on('arpadroid:js-refresh', payload => {
    updateJS(payload);
});

export default { ...config };
