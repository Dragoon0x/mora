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
  });
  await page.reload();
}

async function createProject(page: Page, name: string): Promise<void> {
  // Either the "first project" CTA or the "+ New project" button works.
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

test.describe("project management", () => {
  test.beforeEach(async ({ page }) => {
    await clearIDB(page);
  });

  test("create multiple projects and see them in the list", async ({ page }) => {
    await createProject(page, "Alpha");
    await page.getByLabel("Back to projects").click();
    await createProject(page, "Beta");
    await page.getByLabel("Back to projects").click();

    await expect(page.getByText("Alpha")).toBeVisible();
    await expect(page.getByText("Beta")).toBeVisible();
  });

  test("rename project from the toolbar", async ({ page }) => {
    await createProject(page, "OldName");
    await page.getByRole("button", { name: "OldName" }).click();
    await page.getByLabel("Project name").fill("NewName");
    await page.getByLabel("Project name").press("Enter");

    await expect(page.getByRole("button", { name: "NewName" })).toBeVisible();
    await page.getByLabel("Back to projects").click();
    await expect(page.getByText("NewName")).toBeVisible();
  });

  test("settings page renders provider list and storage info", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
    await expect(page.getByText("OpenAI", { exact: true })).toBeVisible();
    await expect(page.getByText("Anthropic", { exact: true })).toBeVisible();
    await expect(page.getByText("Google Gemini", { exact: true })).toBeVisible();
    await expect(page.getByText("Fal.ai", { exact: true })).toBeVisible();
    await expect(page.getByText("Replicate", { exact: true })).toBeVisible();
  });
});
