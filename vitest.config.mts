import path from "node:path";
import { defineConfig } from "vitest/config";

const includeLive = process.argv.some((arg) => arg.includes("tests/live"));

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      "server-only": path.resolve(
        import.meta.dirname,
        "./tests/mocks/server-only.ts"
      ),
    },
  },
  test: {
    environment: "node",
    include: includeLive
      ? ["tests/live/**/*.test.ts"]
      : ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    testTimeout: 60000,
    hookTimeout: 60000,
  },
});
