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

test.describe("mora M1 canvas", () => {
  test.beforeEach(async ({ page }) => {
    await clearIDB(page);
  });

  test("empty state shows create CTA", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Create your first project/ })).toBeVisible();
  });

  test("create a project and land on its canvas", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Create your first project/ }).click();
    await page.getByLabel("Project name").fill("My Flow");
    await page.getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/p\//);
    await expect(page.getByTestId("canvas-root")).toBeVisible();
  });

  test("double-click canvas spawns the node picker, sticky note appears", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Create your first project/ }).click();
    await page.getByLabel("Project name").fill("Pickr");
    await page.getByRole("button", { name: "Create" }).click();

    const canvas = page.getByTestId("canvas-root");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Double-click on the empty pane (offset away from any controls)
    await page.mouse.dblclick(box!.x + box!.width / 2, box!.y + box!.height / 2);

    await expect(page.getByRole("dialog", { name: "Add a node" })).toBeVisible();
    await page.getByRole("button", { name: /Sticky note/ }).click();
    // The sticky textarea
    await expect(page.locator("textarea[placeholder='Note…']").first()).toBeVisible();
  });

  test("project state persists across reload", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Create your first project/ }).click();
    await page.getByLabel("Project name").fill("Survives");
    await page.getByRole("button", { name: "Create" }).click();

    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    await page.mouse.dblclick(box!.x + 300, box!.y + 200);
    await page.getByRole("button", { name: /Sticky note/ }).click();
    const note = page.locator("textarea[placeholder='Note…']").first();
    await note.click();
    await note.fill("don't forget me");

    // Wait for autosave to flush.
    await expect(page.getByText("saved")).toBeVisible({ timeout: 5000 });

    await page.reload();
    await expect(page.locator("textarea[placeholder='Note…']").first()).toHaveValue("don't forget me");
  });

  test("back to projects shows the created project", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /Create your first project/ }).click();
    await page.getByLabel("Project name").fill("Visible");
    await page.getByRole("button", { name: "Create" }).click();
    await page.getByLabel("Back to projects").click();
    await expect(page.getByText("Visible")).toBeVisible();
  });
});
