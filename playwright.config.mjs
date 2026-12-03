// Browser smoke tests against the production build, served locally under the
// site's real base path. Run "npm run build" first, then "npm run test:e2e".
import { defineConfig } from "@playwright/test";
import { basePath } from "./scripts/serve-build.mjs";

const port = Number(process.env.E2E_PORT || 4220);

export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.spec.mjs",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${port}${basePath()}`,
    reducedMotion: "reduce",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { browserName: "chromium", viewport: { width: 1280, height: 800 } } },
    { name: "phone", use: { browserName: "chromium", viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: {
    command: `node scripts/serve-build.mjs build ${port}`,
    url: `http://127.0.0.1:${port}${basePath()}`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
