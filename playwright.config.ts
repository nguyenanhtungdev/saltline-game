import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
const chrome =
  process.env.CHROME_BIN ||
  (existsSync("/usr/bin/google-chrome") ? "/usr/bin/google-chrome" : undefined);
const testPort = Number(process.env.SALTLINE_TEST_PORT || 5181);
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 300_000,
  workers: 1,
  fullyParallel: false,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${testPort}`,
    viewport: { width: 1280, height: 800 },
    headless: true,
    launchOptions: {
      executablePath: chrome,
      args: ["--no-sandbox", "--enable-webgl", "--enable-unsafe-swiftshader"],
    },
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `npm run preview -- --port ${testPort} --strictPort`,
    port: testPort,
    reuseExistingServer: !process.env.CI,
  },
});
