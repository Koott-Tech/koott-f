const nextJest = require('next/jest');

// next/jest compiles tests with Next's own SWC (no .babelrc, which would switch
// the Next build off SWC) and resolves the '@/' alias from jsconfig. Component
// tests opt into jsdom with a `/** @jest-environment jsdom */` docblock.
const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const config = {
  // NEXT_PUBLIC_API_URL for the API client (see jest.env.js).
  setupFiles: ['<rootDir>/jest.env.js'],
  testPathIgnorePatterns: [
    '/node_modules/',
    // Playwright e2e tests — run with: npx playwright test. Not so the unit tests of the beta's
    // guard and of what it hides (npm run beta): those run here.
    '/e2e/(?!beta/__tests__/)',
    '/.next/',
    '/test-results/',
    '/.claude/',       // agent worktrees (a second checkout with its own node_modules)
    '/.next-[a-z0-9-]+/',
  ],
  modulePathIgnorePatterns: ['<rootDir>/.claude/'],
};

const jestConfig = createJestConfig(config);

// @tanstack/react-table 9 and its store ship ES modules only. Jest loads
// CommonJS, so those packages go through the same SWC transform as src; every
// other package in node_modules stays untransformed (next/jest's default).
// Next bundles them as they are.
module.exports = async () => {
  const resolved = await jestConfig();
  return {
    ...resolved,
    // next/jest's first pattern skips node_modules except the packages Next
    // transpiles: `/node_modules/(?!.pnpm)(?!(geist|…)/)`. Add @tanstack there.
    transformIgnorePatterns: resolved.transformIgnorePatterns.map((pattern) =>
      pattern.replace('/node_modules/(?!.pnpm)(?!(', '/node_modules/(?!.pnpm)(?!(@tanstack|'),
    ),
  };
};
