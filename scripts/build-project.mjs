#!/usr/bin/env node
import { linkProjects } from '../src/project/helpers/linkProjects.mjs';

linkProjects();
const { getProjectCI, shouldLogHeading } = await import('../src/project/projectStore.mjs');

process.setMaxListeners(30);

getProjectCI().build({
    logHeading: shouldLogHeading()
});
