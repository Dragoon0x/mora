import { test, expect, type Page } from "@playwright/test";

async function clearIDB(page: Page): Promise<void> {
  await page.goto("/");
  await page.evaluate(async () => {
    const dbs = await indexedDB.databases();
    await Promise.all(
      dbs.map((d) => new Promise<void>((resolve) => {
        if (!d.name) return resolve();
        const req = indexedDB.deleteDatabase(d.name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      })),
    );
    sessionStorage.clear();
  });
  await page.reload();
}

async function createProject(page: Page, name: string): Promise<void> {
  await page.goto("/");
  const firstBtn = page.getByRole("button", { name: /Create your first project/ });
  if (await firstBtn.isVisible({ timeout: 500 }).catch(() => false)) {
    await firstBtn.click();
  } else {
    await page.getByRole("button", { name: /^New project$/ }).click();
  }
  await page.getByLabel("Project name").fill(name);
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/p\//);
}

test.describe("M4 — agent panel", () => {
  test.beforeEach(async ({ page }) => { await clearIDB(page); });

  test("collapsed panel shows an Ask mora button; expands on click", async ({ page }) => {
    await createProject(page, "AgentTest");
    const button = page.getByRole("button", { name: "Open agent" });
    await expect(button).toBeVisible();
    await button.click();
    await expect(page.getByRole("radiogroup", { name: "Agent mode" })).toBeVisible();
    await expect(page.getByPlaceholder(/Ask mora/)).toBeVisible();
  });

  test("mode switch cycles between Assist / Auto / Plan", async ({ page }) => {
    await createProject(page, "ModeTest");
    await page.getByRole("button", { name: "Open agent" }).click();
    const group = page.getByRole("radiogroup", { name: "Agent mode" });
    // Default is Assist
    await expect(group.getByRole("radio", { name: /Assist/ })).toHaveAttribute("aria-checked", "true");
    await group.getByRole("radio", { name: /Auto/ }).click();
    await expect(group.getByRole("radio", { name: /Auto/ })).toHaveAttribute("aria-checked", "true");
    await group.getByRole("radio", { name: /Plan/ }).click();
    await expect(group.getByRole("radio", { name: /Plan/ })).toHaveAttribute("aria-checked", "true");
  });

  test("sending a message without an Anthropic key shows a friendly error", async ({ page }) => {
    await createProject(page, "NoKey");
    await page.getByRole("button", { name: "Open agent" }).click();
    const composer = page.getByPlaceholder(/Ask mora/);
    await composer.fill("hello");
    await composer.press("Enter");
    await expect(page.getByText(/Anthropic API key/i).first()).toBeVisible({ timeout: 3000 });
  });

  test("cmd+/ toggles the panel", async ({ page }) => {
    await createProject(page, "Shortcut");
    await expect(page.getByRole("button", { name: "Open agent" })).toBeVisible();
    await page.keyboard.press("Meta+/");
    await expect(page.getByPlaceholder(/Ask mora/)).toBeVisible();
    await page.keyboard.press("Meta+/");
    await expect(page.getByRole("button", { name: "Open agent" })).toBeVisible();
  });

  test("model selector is present and switchable", async ({ page }) => {
    await createProject(page, "ModelPick");
    await page.getByRole("button", { name: "Open agent" }).click();
    const select = page.getByLabel("Agent model");
    await expect(select).toBeVisible();
    await select.selectOption("claude-haiku-4-5");
    await expect(select).toHaveValue("claude-haiku-4-5");
  });
});
