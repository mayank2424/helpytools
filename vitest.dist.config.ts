import { defineConfig } from 'vitest/config';

/** Checks over the built site in dist/. Run after `pnpm build`. */
export default defineConfig({ test: { include: ['tests/dist/**/*.test.ts'], environment: 'node', testTimeout: 60_000 } });
