type Level = "debug" | "info" | "warn" | "error";

const LEVEL_PRIORITY: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function envLevel(): Level {
  // Silence verbose logs during tests — keep only warn/error for genuine issues.
  try {
    if (process.env.NODE_ENV === "test" || process.env.VITEST === "true") return "warn";
  } catch {
    // ignore
  }
  try {
    return import.meta.env.DEV ? "debug" : "info";
  } catch {
    return "info";
  }
}

const minLevel = envLevel();

function shouldLog(level: Level): boolean {
  return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[minLevel];
}

function fmt(level: Level, scope: string, message: string): string {
  return `[${level}] ${scope}: ${message}`;
}

export interface Logger {
  debug: (msg: string, ...args: unknown[]) => void;
  info: (msg: string, ...args: unknown[]) => void;
  warn: (msg: string, ...args: unknown[]) => void;
  error: (msg: string, ...args: unknown[]) => void;
  scope: (sub: string) => Logger;
}

export function createLogger(scope: string): Logger {
  return {
    debug: (m, ...a) => { if (shouldLog("debug")) console.debug(fmt("debug", scope, m), ...a); },
    info:  (m, ...a) => { if (shouldLog("info"))  console.info(fmt("info", scope, m), ...a); },
    warn:  (m, ...a) => { if (shouldLog("warn"))  console.warn(fmt("warn", scope, m), ...a); },
    error: (m, ...a) => { if (shouldLog("error")) console.error(fmt("error", scope, m), ...a); },
    scope: (sub) => createLogger(`${scope}/${sub}`),
  };
}

export const log = createLogger("mora");
