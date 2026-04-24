import { describe, expect, it, beforeEach } from "vitest";
import {
  hasPassphrase, isUnlocked, lock, setPassphrase, unlockWithPassphrase,
  saveApiKey, loadApiKey, listKeyMeta, removeApiKey, forgetEverything,
} from "@/crypto/keyManager";

beforeEach(() => { lock(); });

describe("keyManager", () => {
  it("starts with no passphrase and unlocked == false", async () => {
    expect(await hasPassphrase()).toBe(false);
    expect(isUnlocked()).toBe(false);
  });

  it("setPassphrase establishes the salt and unlocks the session", async () => {
    await setPassphrase("first-time-passphrase");
    expect(await hasPassphrase()).toBe(true);
    expect(isUnlocked()).toBe(true);
  });

  it("rejects passphrases shorter than 8 characters", async () => {
    await expect(setPassphrase("short")).rejects.toThrow(/at least 8/);
  });

  it("unlock with the right passphrase restores access; wrong returns false", async () => {
    await setPassphrase("the-right-one-for-sure");
    lock();
    expect(isUnlocked()).toBe(false);
    expect(await unlockWithPassphrase("the-right-one-for-sure")).toBe(true);
    expect(isUnlocked()).toBe(true);
    lock();
    expect(await unlockWithPassphrase("totally-different")).toBe(false);
    expect(isUnlocked()).toBe(false);
  });

  it("saveApiKey + loadApiKey round-trips a key", async () => {
    await setPassphrase("encrypt-this-key-please");
    await saveApiKey("openai", "sk-test-abc-123");
    expect(await loadApiKey("openai")).toBe("sk-test-abc-123");
  });

  it("saveApiKey throws when locked", async () => {
    await setPassphrase("lock-test-passphrase");
    lock();
    await expect(saveApiKey("openai", "x")).rejects.toThrow(/locked/);
  });

  it("listKeyMeta returns presence + proxyUrl without decrypting", async () => {
    await setPassphrase("meta-test-passphrase");
    await saveApiKey("openai", "sk-1");
    await saveApiKey("replicate", "r8_test", "https://proxy.example.com");
    const metas = await listKeyMeta();
    const byProvider = Object.fromEntries(metas.map((m) => [m.provider, m]));
    expect(byProvider.openai).toBeDefined();
    expect(byProvider.replicate?.proxyUrl).toBe("https://proxy.example.com");
  });

  it("removeApiKey deletes one provider's key", async () => {
    await setPassphrase("remove-test-passphrase");
    await saveApiKey("openai", "sk-1");
    await saveApiKey("anthropic", "sk-2");
    await removeApiKey("openai");
    expect(await loadApiKey("openai")).toBeNull();
    expect(await loadApiKey("anthropic")).toBe("sk-2");
  });

  it("forgetEverything wipes salt + probe + keys", async () => {
    await setPassphrase("nuke-everything-please");
    await saveApiKey("openai", "sk-bye");
    await forgetEverything();
    expect(await hasPassphrase()).toBe(false);
    expect(isUnlocked()).toBe(false);
    expect((await listKeyMeta()).length).toBe(0);
  });
});
