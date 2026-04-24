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

test.describe("M5 — polish & QA", () => {
  test.beforeEach(async ({ page }) => { await clearIDB(page); });

  test("Cmd+K opens the command palette with the search focused", async ({ page }) => {
    await createProject(page, "PaletteTest");
    await page.keyboard.press("Meta+k");
    const search = page.getByLabel("Command search");
    await expect(search).toBeVisible();
    await expect(search).toBeFocused();
  });

  test("command palette filters as you type", async ({ page }) => {
    await createProject(page, "PaletteFilter");
    await page.keyboard.press("Meta+k");
    await page.getByLabel("Command search").fill("sticky");
    await expect(page.getByRole("button", { name: /Add: Sticky note/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Add: LLM chat/ })).toBeHidden();
  });

  test("command palette adds a sticky note via Add: Sticky", async ({ page }) => {
    await createProject(page, "PaletteAdd");
    await page.keyboard.press("Meta+k");
    await page.getByLabel("Command search").fill("sticky");
    await page.getByRole("button", { name: /Add: Sticky note/ }).click();
    // Palette closes, sticky appears on the canvas
    await expect(page.getByLabel("Command search")).toBeHidden();
    await expect(page.locator(".react-flow__node-sticky")).toBeVisible();
  });

  test("command palette surfaces the shortcuts reference", async ({ page }) => {
    await createProject(page, "ShortcutsRef");
    // The palette's Help → Keyboard shortcuts entry opens the dialog.
    await page.keyboard.press("Meta+k");
    await page.getByLabel("Command search").fill("shortcuts");
    await page.getByRole("button", { name: /Keyboard shortcuts/ }).click();
    await expect(page.getByRole("heading", { name: "Keyboard shortcuts" })).toBeVisible();
    await expect(page.getByText("Open the node picker at the cursor")).toBeVisible();
  });

  test("group frame spawns and is editable", async ({ page }) => {
    await createProject(page, "GroupTest");
    await page.keyboard.press("Meta+k");
    await page.getByLabel("Command search").fill("group");
    await page.getByRole("button", { name: /Add: Group frame/ }).click();
    await expect(page.locator(".react-flow__node-group")).toBeVisible();
    await expect(page.getByText(/^Group$/)).toBeVisible();
  });
});
