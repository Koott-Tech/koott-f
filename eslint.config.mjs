import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";

// Next 16 removed `next lint`; `npm run lint` runs the ESLint CLI on src, the
// folder `next lint` used to cover. eslint-config-next 16 ships flat config,
// so the FlatCompat bridge is gone.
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
  globalIgnores([".next/**", ".next-check/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
