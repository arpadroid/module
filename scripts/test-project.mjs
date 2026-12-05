#!/usr/bin/env node
import { getProject, shouldLogHeading } from '../src/project/projectStore.mjs';
process.setMaxListeners(20);
const result = await getProject(undefined, undefined, { throwError: true }).test({
    logHeading: shouldLogHeading()
});
if (result?.success === false) {
    process.exitCode = 1;
}
