import { describe, expect, it, vi } from "vitest";
import { withRetry } from "@/exec/retryPolicy";
import { AdapterNonRetryableError, AdapterRetryableError } from "@/providers/ProviderAdapter";

describe("withRetry", () => {
  it("returns the value on first success", async () => {
    const fn = vi.fn(async () => "ok");
    expect(await withRetry(fn)).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on retryable errors and eventually succeeds", async () => {
    let calls = 0;
    const fn = vi.fn(async () => {
      calls++;
      if (calls < 3) throw new AdapterRetryableError("transient", 503);
      return "victory";
    });
    const onRetry = vi.fn();
    const result = await withRetry(fn, { baseMs: 1, maxMs: 5, onRetry, jitter: () => 0 });
    expect(result).toBe("victory");
    expect(fn).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
  });

  it("never retries AdapterNonRetryableError", async () => {
    const fn = vi.fn(async () => { throw new AdapterNonRetryableError("auth", 401); });
    await expect(withRetry(fn, { maxAttempts: 5, baseMs: 1, jitter: () => 0 })).rejects.toThrowError("auth");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("respects maxAttempts and rethrows the last error", async () => {
    const fn = vi.fn(async () => { throw new AdapterRetryableError("flaky"); });
    await expect(withRetry(fn, { maxAttempts: 3, baseMs: 1, jitter: () => 0 })).rejects.toThrowError("flaky");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("throws AbortError if signal aborts mid-backoff", async () => {
    const ac = new AbortController();
    const fn = vi.fn(async () => { throw new AdapterRetryableError("slow"); });
    const p = withRetry(fn, { maxAttempts: 5, baseMs: 100, jitter: () => 1, signal: ac.signal });
    setTimeout(() => ac.abort(), 5);
    await expect(p).rejects.toMatchObject({ name: "AbortError" });
  });
});
