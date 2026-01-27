import { readFile, readdir, access, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import type {
	AccountConfig,
	AccountInfo,
	RotationStrategy,
	RotationEvent,
	NeroPluginConfig,
	AccountQuotas,
} from "./types.js";
import { logDebug, logWarn } from "./logger.js";
import {
	readAuthFile,
	toOpenCodeFormat,
	getAuthPoolPath,
	getActiveAuthPath,
	type NormalizedAuth,
} from "./auth-format-adapter.js";

// Create logger interface matching the usage
const logger = {
	info: (msg: string) => logDebug(msg),
	warn: (msg: string, data?: unknown) => logWarn(msg, data),
	error: (msg: string) => logWarn(msg),
};

/**
 * Decodes a JWT token (simple base64 decode, no verification)
 */
function decodeJWT(token: string): Record<string, unknown> | null {
	try {
		const parts = token.split(".");
		if (parts.length !== 3) return null;
		const payload = Buffer.from(parts[1], "base64url").toString("utf-8");
		return JSON.parse(payload);
	} catch {
		return null;
	}
}

/**
 * Extracts account info from JWT access token
 */
function extractAccountInfo(accessToken: string): {
	accountId?: string;
	email?: string;
	expiresAt?: number;
	tokenStatus?: "valid" | "expiring" | "expired";
} {
	const decoded = decodeJWT(accessToken);
	if (!decoded) return {};

	const auth = decoded["https://api.openai.com/auth"] as
		| { chatgpt_account_id?: string }
		| undefined;
	const profile = decoded["https://api.openai.com/profile"] as
		| { email?: string }
		| undefined;
	const exp = decoded.exp as number | undefined;

	const result: ReturnType<typeof extractAccountInfo> = {
		accountId: auth?.chatgpt_account_id,
		email: profile?.email,
		expiresAt: exp ? exp * 1000 : undefined,
	};

	if (exp) {
		const now = Date.now();
		const expiresAt = exp * 1000;
		const timeRemaining = expiresAt - now;

		if (timeRemaining <= 0) {
			result.tokenStatus = "expired";
		} else if (timeRemaining < 24 * 60 * 60 * 1000) {
			// < 24 hours
			result.tokenStatus = "expiring";
		} else {
			result.tokenStatus = "valid";
		}
	}

	return result;
}

/**
 * Manages multiple OpenAI Codex accounts with automatic rotation
 * 
 * NERO EDITION: Core multi-account management
 */
export class AccountPoolManager {
	private config: NeroPluginConfig;
	private configPath: string;
	private authPoolPath: string;
	private activeAuth: string;
	private accountCache: Map<string, AccountInfo> = new Map();
	private rotationHistory: RotationEvent[] = [];

	constructor(authPoolPath?: string, configPath?: string) {
		// Use configurable path or default from adapter
		this.authPoolPath = authPoolPath || getAuthPoolPath();
		this.activeAuth = getActiveAuthPath();
		this.configPath =
			configPath ||
			join(homedir(), ".opencode", "openai-codex-auth-nero-config.json");
		this.config = {
			accounts: [],
			autoRotate: true,
			rotationStrategy: "round-robin",
			authPoolPath: this.authPoolPath,
		};
	}

	/**
	 * Initialize the manager by loading config and discovering accounts
	 */
	async initialize(): Promise<void> {
		await this.loadConfig();
		await this.discoverAccounts();
		logger.info(
			`[Nero AccountPool] Initialized with ${this.config.accounts?.length || 0} accounts`,
		);
	}

	/**
	 * Load configuration from disk
	 */
	private async loadConfig(): Promise<void> {
		try {
			const data = await readFile(this.configPath, "utf-8");
			const loaded = JSON.parse(data) as Partial<NeroPluginConfig>;
			this.config = { ...this.config, ...loaded };
		} catch (error) {
			// Config doesn't exist yet, use defaults
			logger.info("[Nero AccountPool] Using default configuration");
		}
	}

	/**
	 * Save configuration to disk
	 */
	private async saveConfig(): Promise<void> {
		try {
			const data = JSON.stringify(this.config, null, 2);
			await writeFile(this.configPath, data, "utf-8");
		} catch (error) {
			logger.error(`[Nero AccountPool] Failed to save config: ${error}`);
		}
	}

	/**
	 * Discover accounts from the auth pool directory
	 */
	async discoverAccounts(): Promise<void> {
		try {
			const entries = await readdir(this.authPoolPath, { withFileTypes: true });
			const discovered: AccountConfig[] = [];

			for (const entry of entries) {
				if (!entry.isDirectory()) continue;

				const accountId = entry.name;
				const authPath = join(this.authPoolPath, accountId);
				const authJsonPath = join(authPath, "auth.json");

				// Check if auth.json exists
				try {
					await access(authJsonPath);
					discovered.push({
						id: accountId,
						authPath,
						enabled: true,
					});
				} catch {
					// No auth.json, skip this directory
					continue;
				}
			}

			// Merge with existing config
			const existingIds = new Set(this.config.accounts?.map((a) => a.id) || []);
			const newAccounts = discovered.filter((a) => !existingIds.has(a.id));

			this.config.accounts = [
				...(this.config.accounts || []),
				...newAccounts,
			];

			if (newAccounts.length > 0) {
				await this.saveConfig();
				logger.info(
					`[Nero AccountPool] Discovered ${newAccounts.length} new accounts`,
				);
			}
		} catch (error) {
			logger.error(`[Nero AccountPool] Failed to discover accounts: ${error}`);
		}
	}

	/**
	 * Load account details including tokens
	 * NERO: Supports both Codex CLI and OpenCode formats
	 */
	async loadAccount(accountId: string): Promise<AccountInfo | null> {
		const accountConfig = this.config.accounts?.find((a) => a.id === accountId);
		if (!accountConfig) {
			logger.warn(`[Nero AccountPool] Account ${accountId} not found`);
			return null;
		}

		const authJsonPath = join(accountConfig.authPath, "auth.json");

		try {
			// Use universal reader - supports both formats!
			const normalized = await readAuthFile(authJsonPath);
			
			const accountInfo = extractAccountInfo(normalized.accessToken);

			const fullInfo: AccountInfo = {
				...accountConfig,
				tokens: {
					id_token: normalized.idToken || "",
					access_token: normalized.accessToken,
					refresh_token: normalized.refreshToken,
				},
				...accountInfo,
			};

			// Cache the account
			this.accountCache.set(accountId, fullInfo);

			return fullInfo;
		} catch (error) {
			logger.error(
				`[Nero AccountPool] Failed to load account ${accountId}: ${error}`,
			);
			return {
				...accountConfig,
				tokens: null,
			};
		}
	}

	/**
	 * Get all enabled accounts with their info
	 */
	async getAllAccounts(): Promise<AccountInfo[]> {
		const accounts: AccountInfo[] = [];

		for (const config of this.config.accounts || []) {
			if (!config.enabled) continue;

			const info = await this.loadAccount(config.id);
			if (info) {
				accounts.push(info);
			}
		}

		return accounts;
	}

	/**
	 * Get the currently active account
	 */
	async getActiveAccount(): Promise<AccountInfo | null> {
		if (!this.config.activeAccount) {
			// Try to read from active auth.json
			try {
				const data = await readFile(this.activeAuth, "utf-8");
				const authData = JSON.parse(data) as {
					tokens?: {
						access_token: string;
					};
				};

				if (authData.tokens) {
					const { accountId } = extractAccountInfo(authData.tokens.access_token);
					if (accountId) {
						// Try to find matching account in pool
						const accounts = await this.getAllAccounts();
						const match = accounts.find((a) => a.accountId === accountId);
						if (match) {
							this.config.activeAccount = match.id;
							await this.saveConfig();
							return match;
						}
					}
				}
			} catch {
				// Ignore errors
			}
			return null;
		}

		return await this.loadAccount(this.config.activeAccount);
	}

	/**
	 * Switch to a different account
	 * NERO: Reads source in any format, writes to active in OpenCode format
	 */
	async switchAccount(
		accountId: string,
		reason: RotationEvent["reason"] = "manual",
		details?: string,
	): Promise<boolean> {
		const account = await this.loadAccount(accountId);
		if (!account || !account.tokens) {
			logger.error(`[Nero AccountPool] Cannot switch to ${accountId}: not loaded or no tokens`);
			return false;
		}

		const fromAccount = this.config.activeAccount || "unknown";

		try {
			// 1. Read source account auth (supports both formats)
			const sourceAuthPath = join(account.authPath, "auth.json");
			const normalized = await readAuthFile(sourceAuthPath);

			// 2. Read existing active auth.json (to preserve google, etc.)
			let existingActive;
			try {
				const activeData = await readFile(this.activeAuth, "utf-8");
				existingActive = JSON.parse(activeData);
			} catch {
				existingActive = {}; // File doesn't exist, create new
			}

			// 3. Convert to OpenCode format and merge
			const openCodeFormat = toOpenCodeFormat(normalized, existingActive);

			// 4. Write back to active auth.json
			await writeFile(this.activeAuth, JSON.stringify(openCodeFormat, null, 2), "utf-8");

			// Update config
			this.config.activeAccount = accountId;
			await this.saveConfig();

			// Update account's lastUsed timestamp
			if (account) {
				account.lastUsed = Date.now();
			}

			// Record rotation event
			const event: RotationEvent = {
				timestamp: Date.now(),
				fromAccount,
				toAccount: accountId,
				reason,
				details,
			};
			this.rotationHistory.push(event);

			// Keep only last 100 events
			if (this.rotationHistory.length > 100) {
				this.rotationHistory = this.rotationHistory.slice(-100);
			}

			logger.info(
				`[Nero AccountPool] Switched from ${fromAccount} to ${accountId} (${reason})`,
			);

			return true;
		} catch (error) {
			logger.error(`[Nero AccountPool] Failed to switch account: ${error}`);
			return false;
		}
	}

	/**
	 * Rotate to next available account based on strategy
	 */
	async rotateAccount(reason: RotationEvent["reason"] = "usage_limit"): Promise<boolean> {
		if (!this.config.autoRotate) {
			logger.info("[Nero AccountPool] Auto-rotation is disabled");
			return false;
		}

		const accounts = await this.getAllAccounts();
		const validAccounts = accounts.filter(
			(a) => a.tokens && a.tokenStatus === "valid",
		);

		if (validAccounts.length === 0) {
			logger.error("[Nero AccountPool] No valid accounts available for rotation");
			return false;
		}

		let nextAccount: AccountInfo | null = null;

		switch (this.config.rotationStrategy) {
			case "round-robin": {
				const currentIndex = validAccounts.findIndex(
					(a) => a.id === this.config.activeAccount,
				);
				const nextIndex = (currentIndex + 1) % validAccounts.length;
				nextAccount = validAccounts[nextIndex];
				break;
			}

			case "least-used": {
				nextAccount = validAccounts.reduce((least, current) => {
					if (!least) return current;
					const leastUsed = least.lastUsed || 0;
					const currentUsed = current.lastUsed || 0;
					return currentUsed < leastUsed ? current : least;
				});
				break;
			}

			case "manual":
			default:
				logger.info("[Nero AccountPool] Manual strategy, skipping rotation");
				return false;
		}

		if (nextAccount) {
			return await this.switchAccount(nextAccount.id, reason, `Auto-rotated using ${this.config.rotationStrategy} strategy`);
		}

		return false;
	}

	/**
	 * Get rotation history
	 */
	getRotationHistory(): RotationEvent[] {
		return [...this.rotationHistory];
	}

	/**
	 * Get current configuration
	 */
	getConfig(): NeroPluginConfig {
		return { ...this.config };
	}

	/**
	 * Update configuration
	 */
	async updateConfig(updates: Partial<NeroPluginConfig>): Promise<void> {
		this.config = { ...this.config, ...updates };
		await this.saveConfig();
	}

	/**
	 * Update quotas for an account
	 */
	updateAccountQuotas(accountId: string, quotas: AccountQuotas): void {
		const account = this.accountCache.get(accountId);
		if (account) {
			account.quotas = quotas;
			logDebug(`[Nero AccountPool] Updated quotas for ${accountId}`);
		}
	}
}

// Singleton instance
let poolManager: AccountPoolManager | null = null;

/**
 * Get the singleton AccountPoolManager instance
 */
export function getPoolManager(): AccountPoolManager {
	if (!poolManager) {
		poolManager = new AccountPoolManager();
	}
	return poolManager;
}

/**
 * Initialize the pool manager (call this once at plugin startup)
 */
export async function initializePoolManager(): Promise<void> {
	const manager = getPoolManager();
	await manager.initialize();
}
