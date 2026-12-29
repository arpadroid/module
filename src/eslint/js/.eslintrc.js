import globals from 'globals';
import jsRules from './eslint-js.rules.js';

import eslintPluginImport from 'eslint-plugin-import';
import jsdoc from 'eslint-plugin-jsdoc';
import security from 'eslint-plugin-security';
import xss from 'eslint-plugin-xss';

const config = [
    {
        ignores: ['dist/**', '.tmp/**', 'node_modules/**', 'coverage/**', 'storybook-static/**', 'test/**/dist/**', 'test/**/.tmp/**']
    },
    {
        files: ['**/*.mjs', '**/*.cjs', '**/*.js'],
        languageOptions: {
            ecmaVersion: 'latest',
            sourceType: 'module',
            parserOptions: {
                ecmaFeatures: {
                    jsx: true
                }
            },
            globals: {
                ...globals.browser,
                ...globals.node,
                ...globals.jest,
                google: true
            }
        },
        plugins: {
            import: eslintPluginImport,
            jsdoc,
            security,
            xss
        },
        rules: {
            ...security.configs.recommended.rules,
            ...xss.configs.recommended.rules,
            ...jsRules
        }
    }
];

export default config;
