import { defineConfig, devices } from "@playwright/test";
import { testAgencyNpub } from "./tests/fixtures/agency.mjs";

process.env.NEXT_PUBLIC_AGENCY_NPUB ??= testAgencyNpub;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
    },
  ],
  webServer: {
    command:
      "node scripts/build-e2e.mjs && node scripts/serve-static.mjs",
    url: "http://127.0.0.1:3100/it/",
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_E2E: "1",
      NEXT_PUBLIC_AGENCY_NPUB: testAgencyNpub,
      PORT: "3100",
    },
  },
});
