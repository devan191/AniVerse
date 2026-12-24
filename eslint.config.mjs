import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/", "node_modules/", "next-env.d.ts", ".cache/", "playwright-report/"] },
  ...coreWebVitals,
  ...typescript,
  {
    rules: {
      // <Still> writes its own <picture> with pre-built sizes. See src/components/still.tsx.
      "@next/next/no-img-element": "off",
      // Taking a field out of an object is how the rest is copied without it.
      "@typescript-eslint/no-unused-vars": ["warn", { ignoreRestSiblings: true }],
    },
  },
];

export default config;
