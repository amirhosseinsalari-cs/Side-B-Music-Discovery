import { defineConfig } from "@playwright/test";
const baseURL = "http://localhost:3107";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 8000 },
  use: {
    baseURL,
    channel: process.platform === "win32" ? "chrome" : undefined,
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start",
    url: baseURL + "/api/health",
    timeout: 60000,
    reuseExistingServer: false,
    env: {
      WEB_PORT: "3107",
      E2E: "1",
      APP_ENV: "test",
      APP_ORIGIN: baseURL,
      API_PORT: "4000",
      DATABASE_URL: "",
      REDIS_URL: "",
      SEED_DEMO: "true",
      MOCK_FAILURE: "none",
      CATALOG_MODE: "mock",
      LLM_MODE: "mock",
    },
  },
});
