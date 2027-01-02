/* eslint-disable security/detect-non-literal-fs-filename */
import chalk from 'chalk';
import { existsSync, readdirSync } from 'fs';
import { join } from 'path';

const DEBUG = false;
const WATCH_FILE_PATTERN = /\.(?:[cm]?[jt]s|jsx|tsx|json)$/i;

/**
 * @param {string} directory
 * @returns {string[]}
 */
function getFiles(directory) {
    if (!existsSync(directory)) return [];
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
        const filePath = join(directory, entry.name);
        return entry.isDirectory() ? getFiles(filePath) : [filePath];
    });
}

/**
 * Watches for changes in the project's dependencies and rebuilds the bundle.
 * @param {import('../../project/project.mjs').default} project
 * @returns {import('rollup').Plugin}
 */
export default function watchDeps(project) {
    /** @type {{ path: string; files: string[] }[] | undefined} */
    let dependencyFiles;

    return {
        name: 'watch-deps',
        async watchChange(id) {
            if (id.includes('.i18n.') && id.endsWith('.json')) {
                await project.bundleI18n({ buildI18n: true });
            }
        },
        buildStart() {
            dependencyFiles ??= project.getDependencies().map(({ name, path }) => {
                const distFile = join(path, 'dist', `arpadroid-${name}.js`);
                const sourceFiles = getFiles(join(path, 'src')).filter(file =>
                    WATCH_FILE_PATTERN.test(file)
                );
                return {
                    path,
                    files: sourceFiles.length ? sourceFiles : existsSync(distFile) ? [distFile] : []
                };
            });

            dependencyFiles.forEach(({ path, files }) => {
                files.forEach(file => this.addWatchFile(file));
                if (DEBUG && files.length) {
                    console.log(chalk.yellow.bold('watching'), path, `(${files.length} files)`);
                }
            });
        }
    };
}
