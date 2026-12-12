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

test("test prompt dialog fills placeholders and copies the prompt", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.click("#open-prompt");
  const text = page.locator("#prompt-text");
  await expect(text).toHaveValue(/^Build a small but complete website/);
  await expect(text).toHaveValue(/openpreview\.expect\.json/);

  await page.selectOption("#prompt-stack", { label: "Svelte 5 + Vite" });
  await page.selectOption("#prompt-idea", { label: "Todo list with filters" });
  await expect(text).toHaveValue(/^STACK: Svelte 5 \+ Vite$/m);
  await expect(text).toHaveValue(/^APP IDEA: Todo list with filters$/m);

  // Natural variant: no test hooks.
  await page.uncheck("#prompt-hooks");
  await expect(text).not.toHaveValue(/op-marker/);
  await page.check("#prompt-hooks");

  await page.click("#prompt-copy");
  await expect(page.locator("#prompt-copy")).toHaveText(/copied/i);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  // The OS clipboard may hand text back with CRLF line endings (Windows).
  expect(clip.replace(/\r\n/g, "\n")).toBe(await text.inputValue());
});
