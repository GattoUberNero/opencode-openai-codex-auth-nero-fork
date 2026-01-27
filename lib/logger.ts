import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { PLUGIN_NAME } from './constants.js';

// Logging configuration
export const LOGGING_ENABLED =
  process.env.ENABLE_PLUGIN_REQUEST_LOGGING === '1';
export const DEBUG_ENABLED =
  process.env.DEBUG_CODEX_PLUGIN === '1' || LOGGING_ENABLED;
const LOG_DIR = join(homedir(), '.opencode', 'logs', 'codex-plugin');

// Log startup message about logging state
if (LOGGING_ENABLED) {
  console.log(
    `[${PLUGIN_NAME}] Request logging ENABLED - logs will be saved to:`,
    LOG_DIR,
  );
}
if (DEBUG_ENABLED && !LOGGING_ENABLED) {
  console.log(`[${PLUGIN_NAME}] Debug logging ENABLED`);
}

let requestCounter = 0;

/**
 * Log request data to file (only when LOGGING_ENABLED is true)
 * @param stage - The stage of the request (e.g., "before-transform", "after-transform")
 * @param data - The data to log
 */
export function logRequest(stage: string, data: Record<string, unknown>): void {
  // Only log if explicitly enabled via environment variable
  if (!LOGGING_ENABLED) return;

  // Ensure log directory exists on first log
  if (!existsSync(LOG_DIR)) {
    mkdirSync(LOG_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString();
  const requestId = ++requestCounter;
  const filename = join(LOG_DIR, `request-${requestId}-${stage}.json`);

  try {
    writeFileSync(
      filename,
      JSON.stringify(
        {
          timestamp,
          requestId,
          stage,
          ...data,
        },
        null,
        2,
      ),
      'utf8',
    );
    console.log(`[${PLUGIN_NAME}] Logged ${stage} to ${filename}`);
  } catch (e) {
    const error = e as Error;
    console.error(`[${PLUGIN_NAME}] Failed to write log:`, error.message);
  }
}

/**
 * Log debug information (only when DEBUG_ENABLED is true)
 * @param message - Debug message
 * @param data - Optional data to log
 */
export function logDebug(message: string, data?: unknown): void {
  if (!DEBUG_ENABLED) return;

  if (data !== undefined) {
    console.log(`[${PLUGIN_NAME}] ${message}`, data);
  } else {
    console.log(`[${PLUGIN_NAME}] ${message}`);
  }
}

/**
 * Log warning (always enabled for important issues)
 * @param message - Warning message
 * @param data - Optional data to log
 */
export function logWarn(message: string, data?: unknown): void {
  if (!DEBUG_ENABLED && !LOGGING_ENABLED) return;
  if (data !== undefined) {
    console.warn(`[${PLUGIN_NAME}] ${message}`, data);
  } else {
    console.warn(`[${PLUGIN_NAME}] ${message}`);
  }
}

/**
 * Log informational message (always enabled for important operational info)
 * @param message - Info message
 * @param data - Optional data to log
 */
export function logInfo(message: string, data?: unknown): void {
  if (data !== undefined) {
    console.log(`[${PLUGIN_NAME}] ${message}`, data);
  } else {
    console.log(`[${PLUGIN_NAME}] ${message}`);
  }
}

function getQuotaLogFilePath(): string {
  const override = (process.env.CODEX_QUOTA_LOG_PATH ?? '').trim();
  if (override) return override;
  return join(homedir(), '.opencode', 'logs', 'codex-nero-quotas.log');
}

const QUOTA_LOG_FILE = getQuotaLogFilePath();
const QUOTA_LOG_FALLBACK = join('/tmp', 'codex-nero-quotas.log');

// Always write a startup marker as soon as the logger module loads.
// This proves the plugin is actually loaded, independent of loader/fetch paths.
try {
  const defaultDir = join(homedir(), '.opencode', 'logs');
  if (!existsSync(defaultDir)) {
    mkdirSync(defaultDir, { recursive: true });
  }
  const ts = new Date().toISOString();
  appendFileSync(
    QUOTA_LOG_FILE,
    `[${ts}] [STARTUP] logger module loaded\n`,
    'utf8',
  );
} catch {
  try {
    const ts = new Date().toISOString();
    appendFileSync(
      QUOTA_LOG_FALLBACK,
      `[${ts}] [STARTUP] logger module loaded\n`,
      'utf8',
    );
  } catch {}
}

/**
 * Log quota information to dedicated file (always enabled)
 * @param accountId - Account identifier
 * @param message - Quota message
 */
export function logQuota(accountId: string, message: string): void {
  const timestamp = new Date().toISOString();
  const logLine = `[${timestamp}] [${accountId}] ${message}\n`;

  try {
    // Ensure default log directory exists.
    // If CODEX_QUOTA_LOG_PATH is used, caller is responsible for parent dir.
    const defaultDir = join(homedir(), '.opencode', 'logs');
    if (!existsSync(defaultDir)) {
      mkdirSync(defaultDir, { recursive: true });
    }

    appendFileSync(QUOTA_LOG_FILE, logLine, 'utf8');
  } catch (e) {
    // Fallback to /tmp so we can still prove the plugin is running.
    try {
      appendFileSync(QUOTA_LOG_FALLBACK, logLine, 'utf8');
    } catch {}

    // Only surface failures when debugging.
    if (DEBUG_ENABLED) {
      const err = e as Error;
      console.warn(
        `[${PLUGIN_NAME}] logQuota failed for ${QUOTA_LOG_FILE}: ${err?.message ?? String(e)}`,
      );
    }
  }
}

/**
 * Get the path to quota log file
 */
export function getQuotaLogPath(): string {
  return QUOTA_LOG_FILE;
}

export function getQuotaLogFallbackPath(): string {
  return QUOTA_LOG_FALLBACK;
}
