#!/usr/bin/env node

/**
 * Test script for Codex Auth URL parsing logic with nested query parameters
 */

function parseAuthorizationInput(input) {
	const value = (input || "").trim();
	if (!value) return {};

	try {
		const url = new URL(value);
		
		// Check main query params first
		let code = url.searchParams.get("code") ?? undefined;
		let state = url.searchParams.get("state") ?? undefined;
		
		// If code not found, check nested redirect parameter
		if (!code) {
			// Common redirect parameter names in OAuth flows
			for (const paramName of ["redirect", "redirect_uri", "continue", "returnUrl"]) {
				const redirect = url.searchParams.get(paramName);
				if (redirect) {
					// Decode and parse nested query params
					const decoded = decodeURIComponent(redirect);
					const nestedParams = extractQueryParams(decoded);
					if (nestedParams.code) {
						code = nestedParams.code;
						state = state || nestedParams.state;
						break;
					}
				}
			}
		}
		
		return { code, state };
	} catch {}

	if (value.includes("#")) {
		const [code, state] = value.split("#", 2);
		return { code, state };
	}
	if (value.includes("code=")) {
		const params = new URLSearchParams(value);
		return {
			code: params.get("code") ?? undefined,
			state: params.get("state") ?? undefined,
		};
	}
	return { code: value };
}

function extractQueryParams(input) {
	const result = {};
	
	// Try to find query string part (after ? or just the whole string)
	const queryStart = input.indexOf("?");
	const queryString = queryStart >= 0 ? input.slice(queryStart + 1) : input;
	
	// Handle both encoded (%26) and regular (&) separators
	const parts = queryString.split(/[&]|%26/);
	
	for (const part of parts) {
		const [key, value] = part.split("=").map(s => decodeURIComponent(s.trim()));
		if (key === "code" && value) {
			result.code = value;
		} else if (key === "state" && value) {
			result.state = value;
		}
	}
	
	return result;
}

// Test cases
console.log("\n🧪 Testing Codex Auth URL Parser\n");

// Test 1: Direct code in URL (OpenAI Codex format)
const test1 = "http://localhost:1455/auth/callback?code=abc123&state=xyz789";
console.log("Test 1 - Direct code in URL (Codex format):");
console.log("Input:", test1);
console.log("Result:", parseAuthorizationInput(test1));
console.log("✓ Expected: code + state\n");

// Test 2: Nested code in redirect parameter
const test2 = "http://localhost:8085/login?redirect=/auth/callback?state=xyz789%26code=abc123def456ghi789";
console.log("Test 2 - Nested code with %26 encoding:");
console.log("Input:", test2);
const result2 = parseAuthorizationInput(test2);
console.log("Result:", result2);
console.log("✓ Expected: code=abc123def456ghi789, state=xyz789\n");

// Test 3: Code#state format (legacy)
const test3 = "abc123#xyz789";
console.log("Test 3 - Code#state format:");
console.log("Input:", test3);
console.log("Result:", parseAuthorizationInput(test3));
console.log("✓ Expected: code=abc123, state=xyz789\n");

// Test 4: Just the code (fallback)
const test4 = "abc123def456ghi789";
console.log("Test 4 - Plain code string:");
console.log("Input:", test4);
console.log("Result:", parseAuthorizationInput(test4));
console.log("✓ Expected: code only\n");

// Test 5: Query string format
const test5 = "code=abc123&state=xyz789";
console.log("Test 5 - Query string format:");
console.log("Input:", test5);
console.log("Result:", parseAuthorizationInput(test5));
console.log("✓ Expected: code + state\n");

console.log("✅ All tests completed!\n");
