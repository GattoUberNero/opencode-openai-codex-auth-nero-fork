/**
 * Helper functions for the custom fetch implementation
 * These functions break down the complex fetch logic into manageable, testable units
 */

import type { Auth, OpencodeClient } from '@opencode-ai/sdk';
import { refreshAccessToken } from '../auth/auth.js';
import {
  ERROR_MESSAGES,
  HTTP_STATUS,
  LOG_STAGES,
  OPENAI_HEADER_VALUES,
  OPENAI_HEADERS,
  PLUGIN_NAME,
  URL_PATHS,
} from '../constants.js';
import { logRequest } from '../logger.js';
import { getCodexInstructions, getModelFamily } from '../prompts/codex.js';
import { formatQuotas, parseCodexRateLimits } from '../rate-limits.js';
import type { RequestBody, UserConfig } from '../types.js';
import { normalizeModel, transformRequestBody } from './request-transformer.js';
import { convertSseToJson, ensureContentType } from './response-handler.js';

/**
 * Determines if the current auth token needs to be refreshed
 * @param auth - Current authentication state
 * @returns True if token is expired or invalid
 */
export function shouldRefreshToken(auth: Auth): boolean {
  return auth.type !== 'oauth' || !auth.access || auth.expires < Date.now();
}

/**
 * Refreshes the OAuth token and updates stored credentials
 * @param currentAuth - Current auth state
 * @param client - Opencode client for updating stored credentials
 * @returns Updated auth (throws on failure)
 */
export async function refreshAndUpdateToken(
  currentAuth: Auth,
  client: OpencodeClient,
): Promise<Auth> {
  const refreshToken = currentAuth.type === 'oauth' ? currentAuth.refresh : '';
  const refreshResult = await refreshAccessToken(refreshToken);

  if (refreshResult.type === 'failed') {
    throw new Error(ERROR_MESSAGES.TOKEN_REFRESH_FAILED);
  }

  // Update stored credentials
  await client.auth.set({
    path: { id: 'openai' },
    body: {
      type: 'oauth',
      access: refreshResult.access,
      refresh: refreshResult.refresh,
      expires: refreshResult.expires,
    },
  });

  // Update current auth reference if it's OAuth type
  if (currentAuth.type === 'oauth') {
    currentAuth.access = refreshResult.access;
    currentAuth.refresh = refreshResult.refresh;
    currentAuth.expires = refreshResult.expires;
  }

  return currentAuth;
}

/**
 * Extracts URL string from various request input types
 * @param input - Request input (string, URL, or Request object)
 * @returns URL string
 */
export function extractRequestUrl(input: Request | string | URL): string {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

/**
 * Rewrites OpenAI API URLs to Codex backend URLs
 * @param url - Original URL
 * @returns Rewritten URL for Codex backend
 */
export function rewriteUrlForCodex(url: string): string {
  return url.replace(URL_PATHS.RESPONSES, URL_PATHS.CODEX_RESPONSES);
}

/**
 * Transforms request body and logs the transformation
 * Fetches model-specific Codex instructions based on the request model
 *
 * @param init - Request init options
 * @param url - Request URL
 * @param userConfig - User configuration
 * @param codexMode - Enable CODEX_MODE (bridge prompt instead of tool remap)
 * @returns Transformed body and updated init, or undefined if no body
 */
export async function transformRequestForCodex(
  init: RequestInit | undefined,
  url: string,
  userConfig: UserConfig,
  codexMode = true,
): Promise<{ body: RequestBody; updatedInit: RequestInit } | undefined> {
  if (!init?.body) return undefined;

  try {
    const body = JSON.parse(init.body as string) as RequestBody;
    const originalModel = body.model;

    // Normalize model first to determine which instructions to fetch
    // This ensures we get the correct model-specific prompt
    const normalizedModel = normalizeModel(originalModel);
    const modelFamily = getModelFamily(normalizedModel);

    // Log original request
    logRequest(LOG_STAGES.BEFORE_TRANSFORM, {
      url,
      originalModel,
      model: body.model,
      hasTools: !!body.tools,
      hasInput: !!body.input,
      inputLength: body.input?.length,
      codexMode,
      body: body as unknown as Record<string, unknown>,
    });

    // Fetch model-specific Codex instructions (cached per model family)
    const codexInstructions = await getCodexInstructions(normalizedModel);

    // Transform request body
    const transformedBody = await transformRequestBody(
      body,
      codexInstructions,
      userConfig,
      codexMode,
    );

    // Log transformed request
    logRequest(LOG_STAGES.AFTER_TRANSFORM, {
      url,
      originalModel,
      normalizedModel: transformedBody.model,
      modelFamily,
      hasTools: !!transformedBody.tools,
      hasInput: !!transformedBody.input,
      inputLength: transformedBody.input?.length,
      reasoning: transformedBody.reasoning as unknown,
      textVerbosity: transformedBody.text?.verbosity,
      include: transformedBody.include,
      body: transformedBody as unknown as Record<string, unknown>,
    });

    return {
      body: transformedBody,
      updatedInit: { ...init, body: JSON.stringify(transformedBody) },
    };
  } catch (e) {
    console.error(`[${PLUGIN_NAME}] ${ERROR_MESSAGES.REQUEST_PARSE_ERROR}:`, e);
    return undefined;
  }
}

/**
 * Creates headers for Codex API requests
 * @param init - Request init options
 * @param accountId - ChatGPT account ID
 * @param accessToken - OAuth access token
 * @returns Headers object with all required Codex headers
 */
export function createCodexHeaders(
  init: RequestInit | undefined,
  accountId: string,
  accessToken: string,
  opts?: { model?: string; promptCacheKey?: string },
): Headers {
  const headers = new Headers(init?.headers ?? {});
  headers.delete('x-api-key'); // Remove any existing API key
  headers.set('Authorization', `Bearer ${accessToken}`);
  headers.set(OPENAI_HEADERS.ACCOUNT_ID, accountId);
  headers.set(OPENAI_HEADERS.BETA, OPENAI_HEADER_VALUES.BETA_RESPONSES);
  headers.set(OPENAI_HEADERS.ORIGINATOR, OPENAI_HEADER_VALUES.ORIGINATOR_CODEX);

  const cacheKey = opts?.promptCacheKey;
  if (cacheKey) {
    headers.set(OPENAI_HEADERS.CONVERSATION_ID, cacheKey);
    headers.set(OPENAI_HEADERS.SESSION_ID, cacheKey);
  } else {
    headers.delete(OPENAI_HEADERS.CONVERSATION_ID);
    headers.delete(OPENAI_HEADERS.SESSION_ID);
  }
  headers.set('accept', 'text/event-stream');
  return headers;
}

/**
 * Handles error responses from the Codex API
 * NERO EDITION: Triggers account rotation on usage limits
 * @param response - Error response from API
 * @returns Original response or mapped retryable response
 */
export async function handleErrorResponse(
  response: Response,
): Promise<Response> {
  try {
    const { logQuota } = await import('../logger.js');
    logQuota(
      'DEBUG',
      `handleErrorResponse status=${response.status} hasCodexHeaders=${hasCodexHeaders(response.headers)}`,
    );
  } catch {
    // ignore
  }
  await trackQuotas(response.headers);
  const mapped = await mapUsageLimit404(response);
  const finalResponse = mapped ?? response;

  logRequest(LOG_STAGES.ERROR_RESPONSE, {
    status: finalResponse.status,
    statusText: finalResponse.statusText,
  });

  // NERO EDITION: Trigger auto-rotation on usage limits
  if (finalResponse.status === HTTP_STATUS.TOO_MANY_REQUESTS) {
    try {
      const { getPoolManager } = await import('../account-pool.js');
      const poolManager = getPoolManager();
      const config = poolManager.getConfig();

      if (config.autoRotate) {
        const rotated = await poolManager.rotateAccount('usage_limit');
        if (rotated) {
          console.log(
            `[${PLUGIN_NAME}] [Nero] Auto-rotated to next account due to usage limit`,
          );
        } else {
          console.warn(
            `[${PLUGIN_NAME}] [Nero] Failed to auto-rotate: no available accounts`,
          );
        }
      }
    } catch (error) {
      console.error(`[${PLUGIN_NAME}] [Nero] Auto-rotation error:`, error);
    }
  }

  return finalResponse;
}

/**
 * Handles successful responses from the Codex API
 * Converts SSE to JSON for non-streaming requests (generateText)
 * Passes through SSE for streaming requests (streamText)
 * @param response - Success response from API
 * @param isStreaming - Whether this is a streaming request (stream=true in body)
 * @returns Processed response (SSE→JSON for non-streaming, stream for streaming)
 */
export async function handleSuccessResponse(
  response: Response,
  isStreaming: boolean,
): Promise<Response> {
  try {
    const { logQuota } = await import('../logger.js');
    logQuota(
      'DEBUG',
      `handleSuccessResponse ok=${response.ok} isStreaming=${isStreaming} hasCodexHeaders=${hasCodexHeaders(response.headers)}`,
    );
  } catch {
    // ignore
  }
  await trackQuotas(response.headers);
  const responseHeaders = ensureContentType(response.headers);

  // For non-streaming requests (generateText), convert SSE to JSON
  if (!isStreaming) {
    return await convertSseToJson(response, responseHeaders);
  }

  // For streaming requests (streamText), return stream as-is
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  });
}

function hasCodexHeaders(headers: Headers): boolean {
  let found = false;
  headers.forEach((_value, key) => {
    if (key.toLowerCase().startsWith('x-codex')) found = true;
  });
  return found;
}

async function mapUsageLimit404(response: Response): Promise<Response | null> {
  if (response.status !== HTTP_STATUS.NOT_FOUND) return null;

  const clone = response.clone();
  let text = '';
  try {
    text = await clone.text();
  } catch {
    text = '';
  }
  if (!text) return null;

  let code = '';
  try {
    const parsed = JSON.parse(text) as any;
    code = (parsed?.error?.code ?? parsed?.error?.type ?? '').toString();
  } catch {
    code = '';
  }

  const haystack = `${code} ${text}`.toLowerCase();
  if (
    !/usage_limit_reached|usage_not_included|rate_limit_exceeded|usage limit/i.test(
      haystack,
    )
  ) {
    return null;
  }

  const headers = new Headers(response.headers);
  return new Response(response.body, {
    status: HTTP_STATUS.TOO_MANY_REQUESTS,
    statusText: 'Too Many Requests',
    headers,
  });
}

/**
 * Tracks and updates Codex quotas from response headers
 */
async function trackQuotas(headers: Headers) {
	try {
		const { appendFileSync, mkdirSync, existsSync } = await import("node:fs");
		const { join } = await import("node:path");
		const { homedir } = await import("node:os");
		
		const logDir = join(homedir(), ".opencode", "logs");
		const logFile = join(logDir, "codex-nero-quotas.log");
		
		// Ensure directory exists
		if (!existsSync(logDir)) {
			mkdirSync(logDir, { recursive: true });
		}
		
		const timestamp = new Date().toISOString();
		
		// Debug: log all x-codex headers
		const codexHeaders: string[] = [];
		headers.forEach((value, key) => {
			if (key.toLowerCase().startsWith("x-codex")) {
				codexHeaders.push(`${key}: ${value}`);
			}
		});
		
		if (codexHeaders.length > 0) {
			appendFileSync(logFile, `[${timestamp}] [DEBUG] Headers: ${codexHeaders.join(", ")}\n`);
		} else {
			appendFileSync(logFile, `[${timestamp}] [DEBUG] No x-codex headers\n`);
		}
		
		// Parse and log quotas
		const quotas = parseCodexRateLimits(headers);
		if (quotas) {
			const { getPoolManager } = await import("../account-pool.js");
			const poolManager = getPoolManager();
			const activeAccount = await poolManager.getActiveAccount();
			if (activeAccount) {
				poolManager.updateAccountQuotas(activeAccount.id, quotas);
				const quotaMsg = formatQuotas(quotas);
				appendFileSync(logFile, `[${timestamp}] [${activeAccount.id}] ${quotaMsg}\n`);
			}
		}
	} catch (error) {
		// Silently fail - don't disrupt request flow
	}
}
