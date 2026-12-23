#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const eslintPackagePath = require.resolve('eslint/package.json');
const eslintPath = join(dirname(eslintPackagePath), 'bin', 'eslint.js');
const configPath = resolve(dirname(fileURLToPath(import.meta.url)), '../src/eslint/js/.eslintrc.js');
const args = process.argv.slice(2);
const patterns = args.length > 0 ? args : ['.'];
const result = spawnSync(process.execPath, [eslintPath, '--config', configPath, ...patterns], {
    cwd: process.cwd(),
    stdio: 'inherit'
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
