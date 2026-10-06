import { getEnv } from "./env";

/**
 * Level-based console logger (gating by LOG_LEVEL).
 * The legacy services had Logger with error/apiLog/errorLog/auditLog.
 */

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 } as const;
export type LogLevel = keyof typeof LEVELS;

function currentLevel(): number {
  try {
    return LEVELS[getEnv().LOG_LEVEL as LogLevel] ?? LEVELS.info;
  } catch {
    return LEVELS.info;
  }
}

function emit(level: Exclude<LogLevel, "silent">, args: unknown[]): void {
  if (LEVELS[level] < currentLevel()) return;
  const prefix = `[jfi:${level}]`;
  if (level === "error") console.error(prefix, ...args);
  else if (level === "warn") console.warn(prefix, ...args);
  else console.log(prefix, ...args);
}

export const logger = {
  debug: (...args: unknown[]) => emit("debug", args),
  info: (...args: unknown[]) => emit("info", args),
  warn: (...args: unknown[]) => emit("warn", args),
  error: (...args: unknown[]) => emit("error", args),
};
