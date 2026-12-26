/**
 * @typedef {import('@arpadroid/module').BuildConfigType} BuildConfigType
 */

/** @type {BuildConfigType} */
export default {
    buildType: 'uiComponent',
    buildJS: true,
    buildI18n: true,
    buildDeps: false,
    buildTypes: false,
    minify: true,
    watch: false,
    storybook_port: 6101
};
