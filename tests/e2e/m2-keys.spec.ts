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

async function openPassphraseDialog(page: Page): Promise<void> {
  // Multiple matches are possible (header + banner); click the first visible one.
  const buttons = page.getByRole("button", { name: /^(Set passphrase|Unlock)$/ });
  await buttons.first().click();
}

async function addOpenAIKey(page: Page, value: string): Promise<void> {
  const openaiCard = page.locator(".mora-card", { hasText: "platform.openai.com" });
  await openaiCard.getByRole("button", { name: /Add key|Replace/ }).first().click();
  await page.getByLabel("OpenAI API key").fill(value);
  await page.getByRole("button", { name: /^Save$/ }).click();
}

test.describe("M2 — keys and encryption", () => {
  test.beforeEach(async ({ page }) => {
    await clearIDB(page);
  });

  test("settings prompts to set a passphrase, then allows saving a key", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByText("Set a passphrase to encrypt your keys")).toBeVisible();

    await openPassphraseDialog(page);
    await page.getByLabel("Passphrase", { exact: true }).fill("test-passphrase-1");
    await page.getByLabel("Confirm passphrase").fill("test-passphrase-1");
    await page.getByRole("button", { name: /Save passphrase/ }).click();
    await expect(page.getByText("Set a passphrase to encrypt your keys")).toBeHidden();

    await addOpenAIKey(page, "sk-test-e2e-1234567890");
    await expect(page.getByText("OpenAI key saved")).toBeVisible({ timeout: 5000 });

    const openaiCard = page.locator(".mora-card", { hasText: "platform.openai.com" });
    await expect(openaiCard.getByRole("button", { name: "Replace" })).toBeVisible();
  });

  test("after reload, passphrase is required again but the key is still there", async ({ page }) => {
    await page.goto("/settings");
    await openPassphraseDialog(page);
    await page.getByLabel("Passphrase", { exact: true }).fill("reload-test-passphrase");
    await page.getByLabel("Confirm passphrase").fill("reload-test-passphrase");
    await page.getByLabel(/Remember for this browser session/).uncheck();
    await page.getByRole("button", { name: /Save passphrase/ }).click();

    await addOpenAIKey(page, "sk-roundtrip-key");
    await expect(page.getByText("OpenAI key saved")).toBeVisible();

    await page.reload();
    await expect(page.getByText("Locked — enter your passphrase")).toBeVisible();

    await openPassphraseDialog(page);
    await page.getByLabel("Passphrase", { exact: true }).fill("reload-test-passphrase");
    await page.getByRole("button", { name: /^Unlock$/ }).click();
    await expect(page.getByText("Unlocked")).toBeVisible();

    const openaiCard = page.locator(".mora-card", { hasText: "platform.openai.com" });
    await expect(openaiCard.getByRole("button", { name: "Replace" })).toBeVisible();
  });

  test("wrong passphrase is rejected with a clear message", async ({ page }) => {
    await page.goto("/settings");
    await openPassphraseDialog(page);
    await page.getByLabel("Passphrase", { exact: true }).fill("right-passphrase-here");
    await page.getByLabel("Confirm passphrase").fill("right-passphrase-here");
    await page.getByLabel(/Remember for this browser session/).uncheck();
    await page.getByRole("button", { name: /Save passphrase/ }).click();

    // Lock from the header
    await page.getByRole("button", { name: /^Lock$/ }).click();

    await openPassphraseDialog(page);
    await page.getByLabel("Passphrase", { exact: true }).fill("totally-wrong-nope");
    await page.getByRole("button", { name: /^Unlock$/ }).click();
    await expect(page.getByRole("alert")).toContainText("didn't match");
  });
});
