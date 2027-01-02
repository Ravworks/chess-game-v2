import { defineConfig, devices } from "@playwright/test";

// Not the port of "npm start", so that both can run at once.
const port = 4174;
const address = `http://localhost:${port}`;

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
      testIgnore: "**/speed.spec.ts",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 720 } },
    },
    {
      name: "phone",
      testIgnore: "**/speed.spec.ts",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 640 } },
    },
    // Alone and after the others, so that nothing else slows down what it times.
    {
      name: "speed",
      testMatch: "**/speed.spec.ts",
      dependencies: ["desktop", "phone"],
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 640 } },
    },
  ],
  webServer: {
    // Playwright kills the server after a run. Until the system has cleared that process
    // away, Vite's lock takes it for a running one and refuses to start. The lock is not
    // needed here, because --strictPort already fails if the port is taken.
    command: `npm run build && npx vite preview --port ${port} --strictPort --bypass-lock`,
    url: address,
    reuseExistingServer: false,
  },
});
