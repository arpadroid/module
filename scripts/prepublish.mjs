#!/usr/bin/env node

import { spawnSync } from 'node:child_process';

const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const commands = [
    ['run', 'clean'],
    ['install', '--dry-run=false'],
    ['run', 'build'],
    ['run', 'check:types'],
    ['run', 'lint'],
    ['run', 'test']
];

for (const args of commands) {
    const result = spawnSync(npmCommand, args, {
        cwd: process.cwd(),
        stdio: 'inherit'
    });

    if (result.error) throw result.error;
    if (result.status !== 0) process.exit(result.status ?? 1);
}
