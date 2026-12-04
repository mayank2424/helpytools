import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'semver-checker',
  added: '2026-12-02',
  name: 'Semver range checker',
  category: 'dev',
  summary: 'Check whether versions satisfy an npm style range like ^1.2.3, ~2.0 or >=1.4 <2, with a plain English reason for every answer.',
  keywords: ['semver', 'semantic versioning', 'version range', 'npm version', 'caret', 'tilde', 'semver calculator', 'semver checker', 'package.json version', 'satisfies', 'version compare', 'prerelease'],
  wave: 1,
  steps: [
    'Type a range as you would write it in package.json, for example ^1.2.3 or 1.x || >=2.5.0.',
    'List the versions to test, one per line.',
    'See which ones match, why or why not, and the highest version that fits.',
  ],
  faq: [
    { q: 'What is the difference between ^ and ~?', a: 'A tilde allows patch updates: ~1.2.3 means 1.2.3 up to but not including 1.3.0. A caret allows anything that keeps the left-most non-zero number: ^1.2.3 allows up to 2.0.0, ^0.2.3 up to 0.3.0, and ^0.0.3 only 0.0.3.' },
    { q: 'Why does 2.0.0-beta.1 not match ^1.2.3 or *?', a: 'npm follows a prerelease rule: a version like 1.3.0-beta only matches a range that itself names a prerelease of 1.3.0, such as >=1.3.0-beta.0. That stops you from picking up unstable versions by accident. Tick Include prereleases to switch the rule off, like npm\'s --include-prerelease.' },
    { q: 'Does it behave exactly like npm?', a: 'It follows the rules of node-semver, which npm uses: x-ranges, tilde, caret, hyphen ranges, || unions and the prerelease rule. It uses strict version parsing, so loose forms such as 1.2 or 01.2.3 are reported as invalid versions.' },
  ],
};
