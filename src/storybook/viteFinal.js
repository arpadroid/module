import { dirname, join, resolve } from 'path';

export const MODULE_ROOT = resolve(import.meta.dirname, '../..');
const cwd = process.cwd();
const workspaceRoot = dirname(MODULE_ROOT);
/** @type {import('vite').UserConfig} */
const config = {
    base: '/',
    build: {
        target: 'esnext'
    },
    resolve: {
        alias: [],
        dedupe: ['react', 'react-dom']
    },
    server: {
        allowedHosts: ['127.0.0.1'],
        fs: {
            allow: [cwd, MODULE_ROOT, workspaceRoot, join(cwd, '.storybook')]
        },
        watch: {
            ignored: [
                /node_modules\/(?!@arpadroid\/)/,
                '**/.git/**',
                '**/dist/**/@types/**',
                '**/src/themes/**/*.{css,scss}',
                '**/src/components/**/*.{css,scss}',
                '**/dist/themes/**/*.css',
                '**/*.d.ts',
                '**/.tmp/**'
            ]
        }
    },

    optimizeDeps: {
        exclude: ['storybook', '@mdx-js/react', '@storybook/addon-docs', '@storybook/addon-docs/blocks'],
        include: ['aria-query', 'react', 'react-dom', 'react/jsx-runtime']
    },
    plugins: [],
    define: {}
};
export default config;
