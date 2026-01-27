import { CODEX_RATE_LIMIT_HEADERS } from "./constants.js";
import type { AccountQuotas, QuotaInfo } from "./types.js";

/**
 * Parses Codex rate limit headers from a response
 * @param headers - Response headers
 * @returns Parsed quota information or null if no headers present
 */
export function parseCodexRateLimits(headers: Headers): AccountQuotas | null {
	const primaryUsed = headers.get(CODEX_RATE_LIMIT_HEADERS.PRIMARY_USED_PERCENT);
	const primaryWindow = headers.get(CODEX_RATE_LIMIT_HEADERS.PRIMARY_WINDOW_MINUTES);
	const primaryReset = headers.get(CODEX_RATE_LIMIT_HEADERS.PRIMARY_RESET_AT);

	const secondaryUsed = headers.get(CODEX_RATE_LIMIT_HEADERS.SECONDARY_USED_PERCENT);
	const secondaryWindow = headers.get(CODEX_RATE_LIMIT_HEADERS.SECONDARY_WINDOW_MINUTES);
	const secondaryReset = headers.get(CODEX_RATE_LIMIT_HEADERS.SECONDARY_RESET_AT);

	if (!primaryUsed && !secondaryUsed) {
		return null;
	}

	const quotas: AccountQuotas = {};

	if (primaryUsed) {
		quotas.primary = {
			usedPercent: parseFloat(primaryUsed),
			windowMinutes: parseInt(primaryWindow || "0", 10),
			resetAt: parseInt(primaryReset || "0", 10),
		};
	}

	if (secondaryUsed) {
		quotas.secondary = {
			usedPercent: parseFloat(secondaryUsed),
			windowMinutes: parseInt(secondaryWindow || "0", 10),
			resetAt: parseInt(secondaryReset || "0", 10),
		};
	}
    
    // Add logic to identify "5h" and "weekly"
    // 5h = 300 minutes
    // Weekly = 10080 minutes
    
    return quotas;
}

/**
 * Formats quota information for logging or display
 * @param quotas - Account quotas
 * @returns Readable string describing the status
 */
export function formatQuotas(quotas: AccountQuotas): string {
    const parts: string[] = [];
    
    if (quotas.primary) {
        const type = quotas.primary.windowMinutes === 300 ? "5h" : `${quotas.primary.windowMinutes}m`;
        parts.push(`Primary (${type}): ${quotas.primary.usedPercent}%`);
    }
    
    if (quotas.secondary) {
        const type = quotas.secondary.windowMinutes === 10080 ? "Weekly" : `${quotas.secondary.windowMinutes}m`;
        parts.push(`Secondary (${type}): ${quotas.secondary.usedPercent}%`);
    }
    
    return parts.join(", ");
}

/**
 * Checks if a window represents the 5-hour quota
 */
export function isFiveHourQuota(windowMinutes: number): boolean {
	return windowMinutes === 300;
}

/**
 * Checks if a window represents the weekly quota
 */
export function isWeeklyQuota(windowMinutes: number): boolean {
	return windowMinutes === 10080;
}

/**
 * Gets the 5-hour quota if present
 */
export function getFiveHourQuota(quotas: AccountQuotas): QuotaInfo | null {
	if (quotas.primary && isFiveHourQuota(quotas.primary.windowMinutes)) return quotas.primary;
	if (quotas.secondary && isFiveHourQuota(quotas.secondary.windowMinutes)) return quotas.secondary;
	return null;
}

/**
 * Gets the weekly quota if present
 */
export function getWeeklyQuota(quotas: AccountQuotas): QuotaInfo | null {
	if (quotas.primary && isWeeklyQuota(quotas.primary.windowMinutes)) return quotas.primary;
	if (quotas.secondary && isWeeklyQuota(quotas.secondary.windowMinutes)) return quotas.secondary;
	return null;
}
