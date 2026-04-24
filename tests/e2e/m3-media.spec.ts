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

async function pickerEntry(page: Page, name: RegExp): Promise<ReturnType<Page["getByRole"]>> {
  const dialog = page.getByRole("dialog", { name: "Add a node" });
  await expect(dialog).toBeVisible();
  return dialog.getByRole("button", { name });
}

test.describe("M3 — media nodes", () => {
  test.beforeEach(async ({ page }) => { await clearIDB(page); });

  test("node picker offers all media kinds", async ({ page }) => {
    await createProject(page, "Pic");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    await page.mouse.dblclick(box!.x + 300, box!.y + 240);

    const dialog = page.getByRole("dialog", { name: "Add a node" });
    await expect(dialog).toBeVisible();
    for (const label of ["Image generate", "Image edit", "Video generate", "Image display", "Upload"]) {
      await expect(dialog.getByRole("button", { name: new RegExp(label) })).toBeVisible();
    }
  });

  test("spawns image-gen, video-gen, image-display, file-upload", async ({ page }) => {
    await createProject(page, "Spawn");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();

    const kinds: { label: RegExp; css: string }[] = [
      { label: /Image generate/, css: ".react-flow__node-image-gen" },
      { label: /Video generate/, css: ".react-flow__node-video-gen" },
      { label: /Image display/, css: ".react-flow__node-image-display" },
      { label: /^Upload/, css: ".react-flow__node-file-upload" },
    ];
    // Space the nodes far apart so subsequent double-clicks land on the empty pane, not on a prior node.
    const positions = [
      { x: 200, y: 120 },
      { x: 780, y: 120 },
      { x: 200, y: 520 },
      { x: 780, y: 520 },
    ];
    for (let i = 0; i < kinds.length; i++) {
      const pos = positions[i]!;
      const k = kinds[i]!;
      await page.mouse.dblclick(box!.x + pos.x, box!.y + pos.y);
      const btn = await pickerEntry(page, k.label);
      await btn.click();
      await expect(page.locator(k.css)).toBeVisible();
    }
  });

  test("image-gen inspector shows a model dropdown and warns without a key", async ({ page }) => {
    await createProject(page, "Inspect");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    await page.mouse.dblclick(box!.x + 400, box!.y + 220);
    (await pickerEntry(page, /Image generate/)).click();
    await page.locator(".react-flow__node-image-gen").click();
    await expect(page.getByLabel("Model")).toBeVisible();
    await expect(page.getByText(/No .+ key saved/i).first()).toBeVisible();
  });

  test("file upload node accepts an image and shows it", async ({ page }) => {
    await createProject(page, "UpTest");
    const canvas = page.getByTestId("canvas-root");
    const box = await canvas.boundingBox();
    await page.mouse.dblclick(box!.x + 400, box!.y + 240);
    (await pickerEntry(page, /^Upload/)).click();

    const node = page.locator(".react-flow__node-file-upload").first();
    await expect(node).toBeVisible();

    const hiddenInput = node.locator('input[type="file"]');
    const pngBase64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const bytes = Buffer.from(pngBase64, "base64");
    await hiddenInput.setInputFiles({ name: "tiny.png", mimeType: "image/png", buffer: bytes });

    await expect(node.locator("img")).toBeVisible({ timeout: 5000 });
  });
});
