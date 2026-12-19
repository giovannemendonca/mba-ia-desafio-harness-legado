import js from "@eslint/js";
import tseslint from "typescript-eslint";

// G2: lint sem erro e sem warning em api/ e web/.
// Parametros que comecam com "_" sao ignorados (o errorHandler do Express exige 4 parametros).
export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "kit-gates/**", "harness/**"] },
  {
    files: ["api/src/**/*.ts", "web/src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-unused-vars": "off",
    },
  },
);
