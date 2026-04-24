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

test.describe("M2 — node types", () => {
  test.beforeEach(async ({ page }) => { await clearIDB(page); });

  test("text-prompt and llm-chat nodes can be added from the picker", async ({ page }) => {
    await createProject(page, "M2 Nodes");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();

    // Spawn a text prompt
    await page.mouse.dblclick(box!.x + 260, box!.y + 240);
    await page.getByRole("button", { name: /Text prompt/ }).click();
    await expect(page.locator("textarea[aria-label='Prompt text']")).toBeVisible();

    // Spawn an LLM chat node
    await page.mouse.dblclick(box!.x + 560, box!.y + 240);
    await page.getByRole("button", { name: /LLM chat/ }).click();
    await expect(page.locator(".react-flow__node-llm-chat")).toBeVisible();
  });

  test("LLM node inspector warns when no OpenAI key is set", async ({ page }) => {
    await createProject(page, "KeyWarn");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    await page.mouse.dblclick(box!.x + 400, box!.y + 240);
    await page.getByRole("button", { name: /LLM chat/ }).click();

    // Select the newly-created node
    await page.locator(".react-flow__node-llm-chat").click();

    // Inspector should show the warning
    await expect(page.getByText(/No openai key saved/i)).toBeVisible();
  });

  test("Run-all toolbar button appears when there are executable nodes", async ({ page }) => {
    await createProject(page, "RunBtn");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();

    // Initially: no executable nodes → no Run all
    await expect(page.getByRole("button", { name: "Run all" })).toBeHidden();

    // Add an LLM node
    await page.mouse.dblclick(box!.x + 300, box!.y + 240);
    await page.getByRole("button", { name: /LLM chat/ }).click();

    // Now Run all should appear
    await expect(page.getByRole("button", { name: "Run all" })).toBeVisible();
  });
});
