const nextJest = require('next/jest');

// next/jest compiles tests with Next's own SWC (no .babelrc, which would switch
// the Next build off SWC) and resolves the '@/' alias from jsconfig. Component
// tests opt into jsdom with a `/** @jest-environment jsdom */` docblock.
const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const config = {
  testPathIgnorePatterns: [
    '/node_modules/',
    '/e2e/',           // Playwright e2e tests — run with: npx playwright test
    '/.next/',
    '/test-results/',
  ],
};

module.exports = createJestConfig(config);
