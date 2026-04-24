import { describe, expect, it } from "vitest";
import { newSalt, deriveKey } from "@/crypto/keyDerivation";
import { encryptString, decryptString } from "@/crypto/encryptDecrypt";

describe("crypto", () => {
  it("derives a usable AES-GCM key from a passphrase + salt", async () => {
    const salt = newSalt();
    const key = await deriveKey("mora-test-passphrase-1", salt);
    expect(key.algorithm.name).toBe("AES-GCM");
  });

  it("encrypt/decrypt round-trips a UTF-8 string", async () => {
    const salt = newSalt();
    const key = await deriveKey("hunter2-very-strong", salt);
    const original = "sk-test-1234567890 — naïve résumé 🎨";
    const ct = await encryptString(key, original);
    expect(ct.iv.length).toBe(12);
    const back = await decryptString(key, ct);
    expect(back).toBe(original);
  });

  it("the wrong passphrase fails to decrypt (AEAD authentication)", async () => {
    const salt = newSalt();
    const goodKey = await deriveKey("right-passphrase-pls", salt);
    const ct = await encryptString(goodKey, "hello");
    const badKey = await deriveKey("wrong-passphrase-yes", salt);
    await expect(decryptString(badKey, ct)).rejects.toThrow();
  });

  it("the same passphrase + same salt = the same derived key (idempotent)", async () => {
    const salt = newSalt();
    const k1 = await deriveKey("repeatable-passphrase", salt);
    const k2 = await deriveKey("repeatable-passphrase", salt);
    const ct = await encryptString(k1, "ping");
    const back = await decryptString(k2, ct);
    expect(back).toBe("ping");
  });

  it("a different salt with the same passphrase produces a different key", async () => {
    const k1 = await deriveKey("same-passphrase", newSalt());
    const k2 = await deriveKey("same-passphrase", newSalt());
    const ct = await encryptString(k1, "data");
    await expect(decryptString(k2, ct)).rejects.toThrow();
  });
});
