import { AdapterNonRetryableError } from "@/providers/ProviderAdapter";

export interface RetryOptions {
  maxAttempts?: number;
  baseMs?: number;
  maxMs?: number;
  signal?: AbortSignal;
  onRetry?: (attempt: number, err: Error, delayMs: number) => void;
  /** For deterministic tests — defaults to Math.random. */
  jitter?: () => number;
}

/** Exponential backoff with jitter. Aborts immediately on AbortError / AdapterNonRetryableError. */
export async function withRetry<T>(fn: () => Promise<T>, opts: RetryOptions = {}): Promise<T> {
  const max = opts.maxAttempts ?? 3;
  const base = opts.baseMs ?? 500;
  const cap = opts.maxMs ?? 8000;
  const rng = opts.jitter ?? Math.random;
  let attempt = 0;
  let lastErr: Error | null = null;
  for (; attempt < max; ) {
    attempt++;
    try {
      return await fn();
    } catch (err) {
      const e = err as Error;
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      if (e instanceof AdapterNonRetryableError) throw e;
      lastErr = e;
      if (attempt >= max) break;
      const exp = Math.min(cap, base * Math.pow(2, attempt - 1));
      const delay = Math.floor(exp * (0.5 + rng() * 0.5));
      opts.onRetry?.(attempt, e, delay);
      await sleep(delay, opts.signal);
    }
  }
  throw lastErr ?? new Error("retry exhausted with no captured error");
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    const onAbort = (): void => {
      clearTimeout(t);
      reject(new DOMException("aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
