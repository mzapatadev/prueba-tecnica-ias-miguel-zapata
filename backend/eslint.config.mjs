import eslint from "@eslint/js";
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";
import sonarjs from "eslint-plugin-sonarjs";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["eslint.config.mjs", "dist", "coverage", "jest.config.json"] },
  eslint.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  sonarjs.configs.recommended,
  eslintPluginPrettierRecommended,
  {
    languageOptions: {
      globals: { ...globals.node, ...globals.jest },
      ecmaVersion: 2022,
      sourceType: "module",
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/explicit-function-return-type": ["error", { allowExpressions: true }],
      "@typescript-eslint/no-floating-promises": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-extraneous-class": ["error", { allowWithDecorator: true }],
      "@typescript-eslint/require-await": "error",
      "no-empty": ["error", { allowEmptyCatch: false }],
      "no-console": "error",
      "no-nested-ternary": "error",
      "no-param-reassign": "error",
      "no-var": "error",
      "no-warning-comments": [
        "warn",
        { terms: ["todo", "fixme", "xxx", "pendiente", "revisar"], location: "anywhere" },
      ],
      "no-magic-numbers": [
        "error",
        {
          ignore: [0, 1, -1],
          ignoreArrayIndexes: true,
          enforceConst: true,
          detectObjects: false,
          ignoreEnums: true,
          ignoreNumericLiteralTypes: true,
          ignoreReadonlyClassProperties: true,
          ignoreTypeIndexes: true,
        },
      ],
      "sonarjs/cognitive-complexity": ["error", 15],
      "sonarjs/no-nested-conditional": "error",
    },
  },
  {
    files: ["tests/**/*.ts", "scripts/**/*.ts"],
    // supertest tipa res.body como any: las reglas no-unsafe-* no aportan en las pruebas.
    rules: {
      "no-magic-numbers": "off",
      "sonarjs/no-duplicate-string": "off",
      "sonarjs/no-alphabetical-sort": "off",
      "@typescript-eslint/no-unsafe-member-access": "off",
      "@typescript-eslint/no-unsafe-call": "off",
      "@typescript-eslint/no-unsafe-argument": "off",
      "@typescript-eslint/no-unsafe-assignment": "off",
    },
  },
);
