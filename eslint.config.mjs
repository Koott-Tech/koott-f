import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import fs from "node:fs";
import koott, { API_CLIENT_FILES, API_CLIENT_IGNORES, GUARD_FILES, GUARD_IGNORES } from "./eslint/plugin-koott/index.mjs";

// Next 16 removed `next lint`; `npm run lint` runs the ESLint CLI on src, the
// folder `next lint` used to cover. eslint-config-next 16 ships flat config,
// so the FlatCompat bridge is gone.
// Story 14.2: where raw <img> is an error, and the files still allowed one.
export const IMG_FILES = [
  "src/components/{primitives,composites,sections,templates,features,site}/**/*.{js,jsx,ts,tsx}",
  "src/app/**/*.{js,jsx,ts,tsx}",
];
// The staff portals, dev pages and staff kits are not ported public code.
export const IMG_IGNORES = [
  "**/__tests__/**", "**/*.test.*",
  "src/app/{admin,staff,staff-login,superadmin,psychologist,finance,hr,operations,tasks,marketing,board-kit,dev}/**",
];
export const IMG_ALLOWLIST = JSON.parse(fs.readFileSync(new URL("./eslint/img-element-allowlist.json", import.meta.url), "utf8")).files
  // Brackets are glob classes; a dynamic segment like [slug] must be escaped.
  .map((f) => f.replace(/[[\]]/g, "\\$&"));

const eslintConfig = defineConfig([
  ...nextVitals,
  {
    rules: {
      "react/no-unescaped-entities": "off",
      "@next/next/no-img-element": "off",
      "react-hooks/exhaustive-deps": "warn",
      "import/no-anonymous-default-export": "off",
      // React Hooks plugin v7 (with eslint-config-next 16) adds React Compiler
      // rules as errors. They flag code the compiler cannot optimise, not broken
      // code, and the app does not use the compiler, so they are warnings here.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/static-components": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/use-memo": "warn",
    },
  },
  // The style guard (story 1.1, eslint/plugin-koott): no new raw hex colour,
  // !important or <style dangerouslySetInnerHTML> outside src/styles/. Files
  // that already have them are in eslint/style-guard-allowlist.json, which may
  // only shrink. Tests are left out: their colours are fixtures, not styles.
  {
    files: GUARD_FILES,
    ignores: GUARD_IGNORES,
    plugins: { koott },
    rules: {
      "koott/no-raw-colour": "error",
      "koott/no-important": "error",
      "koott/no-injected-style": "error",
    },
  },
  // The one API client (story 1.2, eslint/plugin-koott): outside src/lib/api,
  // no fetch() to koott-b, no import of the old wrappers, no read of the API
  // URL settings (lib/api/config is their one reader).
  {
    files: API_CLIENT_FILES,
    ignores: API_CLIENT_IGNORES,
    plugins: { koott },
    rules: {
      "koott/one-api-client": "error",
    },
  },
  // Story 1.2 (CM-19, CM-20): helpers live in lib/, analytics has one entry,
  // animation comes from motion/react.
  {
    files: ["src/**/*.{js,jsx,ts,tsx,mjs}"],
    ignores: ["src/analytics/**"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [
          { name: "framer-motion", message: "Import from 'motion/react'." },
          { name: "@/lib/posthog", message: "Import from '@/analytics'." },
        ],
        patterns: [
          { group: ["@/utils/*", "**/src/utils/*", "../utils/*", "../../utils/*", "../../../utils/*"], message: "utils/ folded into lib/ (story 1.2)." },
          { group: ["@/analytics/*"], message: "Import from '@/analytics', the one analytics entry." },
        ],
      }],
    },
  },
  // Content images go through next/image (story 14.2, CH-16, AD-17): raw <img>
  // is an error in the ported public and client code. Files that still draw one
  // are in eslint/img-element-allowlist.json, which may only shrink (held: the
  // move changes pixels, so each file moves only with its gate images at 0 px).
  // src/lib/__tests__/imgElementAllowlist.test.js fails on a stale or new entry.
  {
    files: IMG_FILES,
    ignores: [...IMG_IGNORES, ...IMG_ALLOWLIST],
    rules: {
      "@next/next/no-img-element": "error",
    },
  },
  globalIgnores([".next/**", ".next-*/**", ".claude/**", ".next-check/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
