import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
  },
  {
    // .claude/ holds third-party Claude Code skills (their own scripts), not site code.
    ignores: ["dist/**", "coverage/**", "node_modules/**", ".next/**", "design-reference/**", ".claude/**"],
  },
);
