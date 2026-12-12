import { defineConfig } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4000";
const local = BASE_URL.includes("localhost");

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 10 * 60_000,
  workers: Number(process.env.WORKERS ?? 2),
  reporter: [["list"], ["html", { open: "never" }], ["json", { outputFile: "test-results/compat.json" }]],
  use: { baseURL: BASE_URL, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: local
    ? { command: "pnpm dev", url: BASE_URL, reuseExistingServer: true, timeout: 180_000 }
    : undefined,
});
