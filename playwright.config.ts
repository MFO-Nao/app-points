import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const isCI = !!process.env.CI;
// Set PLAYWRIGHT_BASE_URL to test a deployed app (Vercel preview or production)
// instead of starting a local server.
const remoteBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: remoteBaseURL ?? `http://localhost:${PORT}`,
    trace: "on-first-retry",
  },
  // The app targets iPhone only: test with WebKit (Safari's engine) on an iPhone profile.
  projects: [{ name: "iphone", use: { ...devices["iPhone 15"] } }],
  webServer: remoteBaseURL
    ? undefined
    : {
        // In CI the app is built in an earlier step, so serve the production build.
        command: isCI ? "npm run start" : "npm run dev",
        url: `http://localhost:${PORT}`,
        reuseExistingServer: !isCI,
        timeout: 120_000,
      },
});
