import { test, expect } from "@playwright/test";

/** Studio UI: import a sample, see it rendered in the isolated iframe, switch projects, error reporting. */
test("studio imports samples, previews them in isolation and switches projects", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("website");

  await page.click("#open-samples");
  await page.click("#sample-static-html-css");
  await expect(page.locator("#status-pill")).toHaveText(/ready/i, { timeout: 120_000 });
  const frame = page.frameLocator('[data-testid="openpreview-frame"]');
  await expect(frame.locator("#op-marker")).toBeVisible({ timeout: 60_000 });

  // Isolation: Studio's dark background must not leak into the site.
  const studioBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const siteBg = await frame.locator("body").evaluate((b) => getComputedStyle(b).backgroundColor);
  expect(siteBg).not.toBe(studioBg);

  await expect(page.locator("#file-tree")).toContainText("index.html");

  // Switch to another project.
  await page.click("#open-samples");
  await page.click("#sample-static-html-js");
  await expect(page.locator("#status-pill")).toHaveText(/ready/i, { timeout: 120_000 });
  await expect(frame.locator("#op-button")).toBeVisible({ timeout: 60_000 });

  await page.click("#btn-stop");
  await expect(page.locator("#status-pill")).toHaveText(/stopped/i);
});

test("unsupported projects are reported, not silently broken", async ({ page }) => {
  await page.goto("/");
  const { zipSync, strToU8 } = await import("fflate");
  const zip = Buffer.from(zipSync({ "app.py": strToU8("print('hi')"), "requirements.txt": strToU8("flask") }));
  await page.setInputFiles("#zip-input", { name: "python-app.zip", mimeType: "application/zip", buffer: zip });
  await expect(page.locator("#status-pill")).toHaveText(/error/i, { timeout: 30_000 });
  await expect(page.locator("#error-card")).toContainText(/Python/);
});
