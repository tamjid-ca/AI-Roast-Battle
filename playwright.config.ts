import fs from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const SYSTEM_CHROME_PATH =
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const hasSystemChrome = fs.existsSync(SYSTEM_CHROME_PATH);

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "on-first-retry",
    ...(hasSystemChrome
      ? {
          launchOptions: {
            executablePath: SYSTEM_CHROME_PATH,
          },
        }
      : {}),
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
  webServer: {
    command: "npx next start -p 3100 -H 127.0.0.1",
    url: "http://127.0.0.1:3100/sign-in",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
