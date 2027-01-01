import { defineConfig } from "vitest/config";

// Tests without a screen end in .test.ts. Browser tests end in .spec.ts.
export default defineConfig({
  test: { include: ["src/**/*.test.ts"] },
});
