import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { homedir } from "node:os";

/**
 * Universal auth format adapter
 * Supports both Codex CLI format and OpenCode format
 */

// Codex CLI format (original from openai/codex)
export interface CodexAuthFormat {
	OPENAI_API_KEY: string | null;
	tokens: {
		id_token: string;
		access_token: string;
		refresh_token: string;
		account_id: string;
	};
	last_refresh: number; // timestamp in milliseconds
}

// OpenCode format (used by OpenCode SDK)
export interface OpenCodeAuthFormat {
	openai: {
		type: "oauth";
		access: string;
		refresh: string;
		expires: number; // timestamp in seconds
		accountId: string;
	};
	google?: unknown; // May contain Google auth
}

// Normalized internal format
export interface NormalizedAuth {
	accessToken: string;
	refreshToken: string;
	idToken?: string;
	accountId: string;
	expires: number; // timestamp in milliseconds
}

/**
 * Detect auth file format
 */
export function detectAuthFormat(data: unknown): "codex" | "opencode" | "unknown" {
	if (!data || typeof data !== "object") return "unknown";

	const obj = data as Record<string, unknown>;

	// Check for Codex format
	if ("tokens" in obj && typeof obj.tokens === "object") {
		const tokens = obj.tokens as Record<string, unknown>;
		if ("access_token" in tokens && "refresh_token" in tokens) {
			return "codex";
		}
	}

	// Check for OpenCode format
	if ("openai" in obj && typeof obj.openai === "object") {
		const openai = obj.openai as Record<string, unknown>;
		if ("access" in openai && "refresh" in openai && "type" in openai) {
			return "opencode";
		}
	}

	return "unknown";
}

/**
 * Parse Codex CLI format to normalized format
 */
export function parseCodexFormat(data: CodexAuthFormat): NormalizedAuth {
	const exp = data.tokens.access_token
		? extractExpiryFromJWT(data.tokens.access_token)
		: data.last_refresh + 30 * 24 * 60 * 60 * 1000; // Default 30 days

	return {
		accessToken: data.tokens.access_token,
		refreshToken: data.tokens.refresh_token,
		idToken: data.tokens.id_token,
		accountId: data.tokens.account_id,
		expires: exp,
	};
}

/**
 * Parse OpenCode format to normalized format
 */
export function parseOpenCodeFormat(data: OpenCodeAuthFormat): NormalizedAuth {
	return {
		accessToken: data.openai.access,
		refreshToken: data.openai.refresh,
		accountId: data.openai.accountId,
		expires: data.openai.expires * 1000, // Convert seconds to milliseconds
	};
}

/**
 * Convert normalized format to OpenCode format
 */
export function toOpenCodeFormat(
	normalized: NormalizedAuth,
	existingData?: OpenCodeAuthFormat,
): OpenCodeAuthFormat {
	const base: OpenCodeAuthFormat = existingData || { openai: {} as any };

	base.openai = {
		type: "oauth",
		access: normalized.accessToken,
		refresh: normalized.refreshToken,
		expires: Math.floor(normalized.expires / 1000), // Convert ms to seconds
		accountId: normalized.accountId,
	};

	return base;
}

/**
 * Convert normalized format to Codex format
 */
export function toCodexFormat(normalized: NormalizedAuth): CodexAuthFormat {
	return {
		OPENAI_API_KEY: null,
		tokens: {
			id_token: normalized.idToken || "",
			access_token: normalized.accessToken,
			refresh_token: normalized.refreshToken,
			account_id: normalized.accountId,
		},
		last_refresh: Date.now(),
	};
}

/**
 * Extract expiry timestamp from JWT token
 */
function extractExpiryFromJWT(token: string): number {
	try {
		const parts = token.split(".");
		if (parts.length !== 3) return Date.now() + 30 * 24 * 60 * 60 * 1000;

		const payload = Buffer.from(parts[1], "base64url").toString("utf-8");
		const decoded = JSON.parse(payload) as { exp?: number };

		if (decoded.exp) {
			return decoded.exp * 1000; // Convert seconds to milliseconds
		}
	} catch {
		// Ignore errors
	}

	return Date.now() + 30 * 24 * 60 * 60 * 1000; // Default 30 days
}

/**
 * Universal auth file reader
 * Automatically detects and parses both Codex and OpenCode formats
 */
export async function readAuthFile(filePath: string): Promise<NormalizedAuth> {
	const content = await readFile(filePath, "utf-8");
	const data = JSON.parse(content);

	const format = detectAuthFormat(data);

	switch (format) {
		case "codex":
			return parseCodexFormat(data as CodexAuthFormat);
		case "opencode":
			return parseOpenCodeFormat(data as OpenCodeAuthFormat);
		default:
			throw new Error(`Unknown auth format in ${filePath}`);
	}
}

/**
 * Get configurable auth pool path
 * Defaults to ~/.local/share/opencode/auth-pool but can be overridden
 */
export function getAuthPoolPath(): string {
	// Check for custom path in config
	const configPath = join(
		homedir(),
		".opencode",
		"openai-codex-auth-nero-config.json",
	);

	try {
		const config = require(configPath);
		if (config.authPoolPath) {
			return config.authPoolPath;
		}
	} catch {
		// Config doesn't exist or is invalid, use default
	}

	// Default to OpenCode's auth-pool
	return join(homedir(), ".local", "share", "opencode", "auth-pool");
}

/**
 * Get active auth file path
 */
export function getActiveAuthPath(): string {
	return join(homedir(), ".local", "share", "opencode", "auth.json");
}
