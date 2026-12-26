import defaults from "./playwright.config";
import type { PlaywrightTestConfig } from "@playwright/test";
const server = defaults.webServer as Exclude<
  PlaywrightTestConfig["webServer"],
  undefined | unknown[]
>;
export default {
  ...defaults,
  testDir: "./tests/outage",
  webServer: { ...server, env: { ...server.env, MOCK_FAILURE: "malformed" } },
};
