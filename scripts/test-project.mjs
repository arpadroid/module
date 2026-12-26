#!/usr/bin/env node
import { linkProjects } from '../src/project/helpers/linkProjects.mjs';

linkProjects();
const { getProject, shouldLogHeading } = await import('../src/project/projectStore.mjs');
process.setMaxListeners(20);
const result = await getProject(undefined, undefined, { throwError: true }).test({
    logHeading: shouldLogHeading()
});
if (result?.success === false) {
    process.exitCode = 1;
}
