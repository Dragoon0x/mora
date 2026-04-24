import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    globals: true,
    environment: "happy-dom",
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/unit/**/*.test.ts", "tests/unit/**/*.test.tsx", "tests/integration/**/*.test.ts", "tests/integration/**/*.test.tsx"],
    environmentMatchGlobs: [
      // Integration tests touch IndexedDB + Blobs; Node's native env handles them best.
      ["tests/integration/**", "node"],
    ],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: [
        "src/exec/**",
        "src/providers/**",
        "src/persistence/**",
        "src/crypto/**",
        "src/state/**",
        "src/lib/**",
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        branches: 75,
        statements: 80,
      },
    },
  },
});
