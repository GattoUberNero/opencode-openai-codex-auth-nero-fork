import type { Auth, Provider, Model } from "@opencode-ai/sdk";

/**
 * Plugin configuration from ~/.opencode/openai-codex-auth-config.json
 */
export interface PluginConfig {
	/**
	 * Enable CODEX_MODE (Codex-OpenCode bridge prompt instead of tool remap)
	 * @default true
	 */
	codexMode?: boolean;
}

/**
 * User configuration structure from opencode.json
 */
export interface UserConfig {
	global: ConfigOptions;
	models: {
		[modelName: string]: {
			options?: ConfigOptions;
			variants?: Record<string, (ConfigOptions & { disabled?: boolean }) | undefined>;
			[key: string]: unknown;
		};
	};
}

/**
 * Configuration options for reasoning and text settings
 */
export interface ConfigOptions {
	reasoningEffort?: "none" | "minimal" | "low" | "medium" | "high" | "xhigh";
	reasoningSummary?: "auto" | "concise" | "detailed" | "off" | "on";
	textVerbosity?: "low" | "medium" | "high";
	include?: string[];
}

/**
 * Reasoning configuration for requests
 */
export interface ReasoningConfig {
	effort: "none" | "minimal" | "low" | "medium" | "high" | "xhigh";
	summary: "auto" | "concise" | "detailed" | "off" | "on";
}

/**
 * OAuth server information
 */
export interface OAuthServerInfo {
	port: number;
	ready: boolean;
	close: () => void;
	waitForCode: (state: string) => Promise<{ code: string } | null>;
}

/**
 * PKCE challenge and verifier
 */
export interface PKCEPair {
	challenge: string;
	verifier: string;
}

/**
 * Authorization flow result
 */
export interface AuthorizationFlow {
	pkce: PKCEPair;
	state: string;
	url: string;
}

/**
 * Token exchange success result
 */
export interface TokenSuccess {
	type: "success";
	access: string;
	refresh: string;
	expires: number;
}

/**
 * Token exchange failure result
 */
export interface TokenFailure {
	type: "failed";
}

/**
 * Token exchange result
 */
export type TokenResult = TokenSuccess | TokenFailure;

/**
 * Parsed authorization input
 */
export interface ParsedAuthInput {
	code?: string;
	state?: string;
}

/**
 * JWT payload with ChatGPT account info
 */
export interface JWTPayload {
	"https://api.openai.com/auth"?: {
		chatgpt_account_id?: string;
	};
	[key: string]: unknown;
}

/**
 * Message input item
 */
export interface InputItem {
	id?: string;
	type: string;
	role: string;
	content?: unknown;
	[key: string]: unknown;
}

/**
 * Request body structure
 */
export interface RequestBody {
	model: string;
	store?: boolean;
	stream?: boolean;
	instructions?: string;
	input?: InputItem[];
	tools?: unknown;
	reasoning?: Partial<ReasoningConfig>;
	text?: {
		verbosity?: "low" | "medium" | "high";
	};
	include?: string[];
	providerOptions?: {
		openai?: Partial<ConfigOptions> & { store?: boolean; include?: string[] };
		[key: string]: unknown;
	};
	/** Stable key to enable prompt-token caching on Codex backend */
	prompt_cache_key?: string;
	max_output_tokens?: number;
	max_completion_tokens?: number;
	[key: string]: unknown;
}

/**
 * SSE event data structure
 */
export interface SSEEventData {
	type: string;
	response?: unknown;
	[key: string]: unknown;
}

/**
 * Cache metadata for Codex instructions
 */
export interface CacheMetadata {
	etag: string | null;
	tag: string;
	lastChecked: number;
	url: string;
}

/**
 * ========================================
 * NERO EDITION: Multi-Account Management
 * ========================================
 */

/**
 * Account configuration in the pool
 */
export interface AccountConfig {
	/** Unique identifier for the account */
	id: string;
	/** Path to the account's auth directory */
	authPath: string;
	/** Whether this account is enabled for use */
	enabled: boolean;
	/** Optional display name */
	displayName?: string;
}

/**
 * Account information with loaded tokens
 */
export interface AccountInfo extends AccountConfig {
	/** Loaded auth tokens */
	tokens: {
		id_token: string;
		access_token: string;
		refresh_token: string;
	} | null;
	/** Account ID extracted from JWT */
	accountId?: string;
	/** Email extracted from JWT */
	email?: string;
	/** Token expiry status */
	tokenStatus?: 'valid' | 'expiring' | 'expired';
	/** Token expiry timestamp */
	expiresAt?: number;
	/** Last rotation timestamp */
	lastUsed?: number;
	/** Codex-specific quotas */
	quotas?: AccountQuotas;
}

/**
 * Quota information from Codex headers
 */
export interface QuotaInfo {
	usedPercent: number;
	windowMinutes: number;
	resetAt: number;
}

/**
 * Grouped account quotas
 */
export interface AccountQuotas {
	primary?: QuotaInfo;
	secondary?: QuotaInfo;
}

/**
 * Rotation strategy types
 */
export type RotationStrategy = 
	| 'round-robin'    // Cycle through accounts in order
	| 'least-used'     // Use the account with oldest lastUsed timestamp
	| 'manual';        // No automatic rotation

/**
 * Nero plugin configuration
 */
export interface NeroPluginConfig extends PluginConfig {
	/** List of configured accounts */
	accounts?: AccountConfig[];
	/** Currently active account ID */
	activeAccount?: string;
	/** Enable automatic rotation on usage limits */
	autoRotate?: boolean;
	/** Rotation strategy to use */
	rotationStrategy?: RotationStrategy;
	/** Path to auth pool directory */
	authPoolPath?: string;
}

/**
 * Account rotation event
 */
export interface RotationEvent {
	/** Timestamp of rotation */
	timestamp: number;
	/** Account switched from */
	fromAccount: string;
	/** Account switched to */
	toAccount: string;
	/** Reason for rotation */
	reason: 'usage_limit' | 'manual' | 'token_expired' | 'error';
	/** Additional details */
	details?: string;
}

/**
 * GitHub release data
 */
export interface GitHubRelease {
	tag_name: string;
	[key: string]: unknown;
}

// Re-export SDK types for convenience
export type { Auth, Provider, Model };
