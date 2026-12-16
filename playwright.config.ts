import { availableParallelism } from "node:os";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3000;
const isCI = !!process.env.CI;
// The app as it is deployed: always in CI, and for check:config, which runs the whole suite at once,
// too much for the development server.
const production = isCI || process.env.E2E_BUILD === "1";
// Set PLAYWRIGHT_BASE_URL to test a deployed app (Vercel preview or production)
// instead of starting a local server.
const remoteBaseURL = process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // Half the processors, as by default, but no more than 6: beyond that, WebKit pages starve and
  // draw so few frames that Playwright waits in vain for an element to stand still before a tap.
  workers: Math.min(6, Math.max(1, Math.floor(availableParallelism() / 2))),
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  // A test that passes only when tried again fails the run: it would hide a real problem.
  failOnFlakyTests: isCI,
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
        // The production build is made in an earlier step (npm run build).
        command: production ? "npm run start" : "npm run dev",
        url: `http://localhost:${PORT}`,
        // Never a development server left running, when the build is the one to test.
        reuseExistingServer: !production,
        timeout: 120_000,
      },
});
