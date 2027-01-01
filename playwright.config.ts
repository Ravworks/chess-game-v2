import { defineConfig, devices } from "@playwright/test";

const address = "http://localhost:4173";

// Browser tests end in .spec.ts and run against the built page.
export default defineConfig({
  testDir: "src",
  testMatch: "**/*.spec.ts",
  outputDir: "artifacts/test-results",
  forbidOnly: !!process.env.CI,
  reporter: "line",
  use: { baseURL: address },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } },
    },
    {
      name: "phone",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 640 } },
    },
  ],
  webServer: {
    command: "npm run build && npx vite preview --port 4173 --strictPort",
    url: address,
    reuseExistingServer: false,
  },
});
