#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const isConsumerInstall = packageRoot.includes(`${resolve('/node_modules')}/`) || packageRoot.includes('/node_modules/');

if (isConsumerInstall) process.exit(0);

// const patch = spawnSync('npx', ['patch-package'], { stdio: 'inherit' });
// if (patch.status !== 0) process.exit(patch.status ?? 1);

const playwright = spawnSync('npx', ['playwright', 'install'], { stdio: 'inherit' });
process.exit(playwright.status ?? 1);
