import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: "http://127.0.0.1:5181",
    channel: process.env.CI ? undefined : "chrome",
    viewport: { width: 1440, height: 900 },
  },
  webServer: [
    {
      command: "npm run preview -- --host 127.0.0.1 --port 5181 --strictPort",
      url: "http://127.0.0.1:5181",
      reuseExistingServer: false,
      timeout: 30000,
    },
    {
      command: "npx vite --host 127.0.0.1 --port 5182 --strictPort",
      url: "http://127.0.0.1:5182/tests/fixtures/agent-message.html",
      reuseExistingServer: false,
      timeout: 30000,
    },
  ],
});
