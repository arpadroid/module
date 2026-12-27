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
        alias: []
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
                '**/*.d.ts',
                '**/.tmp/**'
            ]
        }
    },

    optimizeDeps: {
        exclude: ['storybook'],
        include: ['aria-query']
    },
    plugins: [],
    define: {}
};
export default config;
