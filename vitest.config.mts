import { defineConfig } from "vitest/config";

// Vitest runs only the Convex backend tests (tests/convex), which need
// convex-test and Vite's import.meta.glob. Everything else stays on Node's
// built-in runner (`npm test`).
export default defineConfig({
  test: {
    include: ["tests/convex/**/*.test.ts"],
    environment: "edge-runtime",
    server: { deps: { inline: ["convex-test"] } },
  },
});
