import globals from 'globals';
import jsRules from './eslint-js.rules.js';

import eslintPluginImport from 'eslint-plugin-import';
import jsdoc from 'eslint-plugin-jsdoc';
import security from 'eslint-plugin-security';
import xss from 'eslint-plugin-xss';

let sonarjs;
try {
    ({ default: sonarjs } = await import('eslint-plugin-sonarjs'));
} catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`SonarJS config unavailable: ${message.split('\n')[0]}`);
}

const activeJsRules = Object.fromEntries(
    Object.entries(jsRules).filter(([name]) => sonarjs || !name.startsWith('sonarjs/'))
);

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
            ...(sonarjs && { sonarjs }),
            xss
        },
        rules: {
            ...security.configs.recommended.rules,
            ...xss.configs.recommended.rules,
            ...(sonarjs?.configs.recommended.rules || {}),
            ...activeJsRules
        }
    }
];

export default config;
