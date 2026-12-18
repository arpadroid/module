// Minimal ESM Jest setup for the module project
// Ensures `jest` is available as a global for tests that call jest.useRealTimers()
import { jest as jestGlobal } from '@jest/globals';

Object.assign(globalThis, { __JEST_SETUP: true, jest: jestGlobal });
if (typeof global !== 'undefined') Object.assign(global, { jest: jestGlobal });
