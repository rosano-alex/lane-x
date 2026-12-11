import { defineConfig } from "tsup";

// Entries other than the core must not bundle their own copy of it, or
// scheduler and observer state would be duplicated.
export default defineConfig({
  entry: {
    index: "src/index.ts",
    react: "src/react.ts",
    worker: "src/worker.ts",
  },
  format: ["esm", "cjs"],
  // Explicit extensions: the package has no "type", so a plain .js would be CJS.
  outExtension: ({ format }) => ({ js: format === "cjs" ? ".cjs" : ".mjs" }),
  dts: true,
  tsconfig: "tsconfig.build.json",
  clean: true,
  external: ["@codigos/lane-x"],
});
