#!/usr/bin/env node

const { getProjectCI, shouldLogHeading } = await import('../src/project/projectStore.mjs');

process.setMaxListeners(30);

getProjectCI().build({
    logHeading: shouldLogHeading()
});
