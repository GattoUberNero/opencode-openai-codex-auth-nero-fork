# AGENTS.md

---

## 🔥 NERO EDITION - DEVELOPMENT CONTEXT

**Created**: 2026-01-24  
**Purpose**: Multi-account management & auto-rotation for ChatGPT Plus/Pro Codex access  
**Status**: ⚠️ **Experimental Fork** - Not currently installed in OpenCode  

### 📋 What Was Done vs. Original

This is a **fork** of [opencode-openai-codex-auth](https://github.com/numman-ali/opencode-openai-codex-auth) v4.4.0 with the following additions:

#### ✅ New Files Created:
1. **`lib/account-pool.ts`** (458 lines)
   - `AccountPoolManager` class for managing multiple ChatGPT accounts
   - Auto-discovery from `~/.local/share/opencode/auth-pool/`
   - Account switching with token lifecycle management
   - Rotation strategies: round-robin, least-used, manual
   - Rotation history tracking (last 100 events)
   - Singleton pattern with `getPoolManager()` / `initializePoolManager()`

2. **`lib/auth-format-adapter.ts`** (200 lines)
   - Universal auth format converter
   - Supports **2 formats**:
     - **Codex CLI format**: `tokens.access_token`, `tokens.refresh_token`, `last_refresh`
     - **OpenCode format**: `openai.access`, `openai.refresh`, `openai.expires`
   - Auto-detection: `detectAuthFormat()`
   - Bidirectional conversion: `toOpenCodeFormat()`, `toCodexFormat()`
   - JWT expiry extraction from access tokens
   - Configurable auth pool path via config

3. **`lib/types.ts`** - Extended Types
   - `AccountConfig`: Account metadata (id, authPath, enabled, displayName)
   - `AccountInfo`: Full account with tokens, status, email
   - `RotationStrategy`: 'round-robin' | 'least-used' | 'manual'
   - `RotationEvent`: Rotation history tracking
   - `NeroPluginConfig`: Extended plugin configuration

#### 🔧 Modified Files:
1. **`index.ts`**:
   - Added `initializePoolManager()` call at plugin startup
   - Imports for account pool manager

2. **`lib/request/fetch-helpers.ts`**:
   - Enhanced `handleErrorResponse()` to detect `usage_limit_reached`
   - Auto-rotation trigger on HTTP 429 (Too Many Requests)
   - Calls `poolManager.rotateAccount("usage_limit")` when enabled

### 🏗️ Architecture Decisions

#### Why Not Modify Original Plugin?
- **Separation of concerns**: Original plugin handles auth, Nero adds orchestration
- **Backward compatibility**: Original users unaffected
- **Experimental status**: Multi-account is power-user feature

#### Auth File Locations - Critical Understanding

**OpenCode Auth Structure**:
```
~/.local/share/opencode/
├── auth.json                    # ACTIVE account (OpenCode format)
└── auth-pool/                   # Pool of all accounts
    ├── 01/auth.json            # Can be Codex CLI format
    ├── 02/auth.json            # Can be Codex CLI format
    ├── 03/auth.json            # Can be OpenCode format
    ├── 04/auth.json            # Mixed formats supported!
    └── 05/auth.json
```

**Format Differences**:
| Field | Codex CLI | OpenCode |
|-------|-----------|----------|
| Access token | `tokens.access_token` | `openai.access` |
| Refresh token | `tokens.refresh_token` | `openai.refresh` |
| Account ID | `tokens.account_id` | `openai.accountId` |
| Expiry | `last_refresh` (ms) | `expires` (seconds) |
| Type field | ❌ None | ✅ `type: "oauth"` |
| Google auth | ❌ Not preserved | ✅ Preserved in merge |

**Why Universal Adapter?**:
- Users may have auth files from Codex CLI (`openai/codex`)
- Users may have auth files from OpenCode
- Plugin must read both, write OpenCode format
- Switching preserves Google OAuth if present

#### Rotation Flow

```
User Request → OpenCode → Original Plugin
                              ↓
                    Fetch to Codex Backend
                              ↓
                    429 Too Many Requests?
                              ↓
                    handleErrorResponse()
                              ↓
                    poolManager.rotateAccount()
                              ↓
                    Read next account (any format)
                              ↓
                    Convert to OpenCode format
                              ↓
                    Write to ~/.local/share/opencode/auth.json
                              ↓
                    Next request uses new account ✅
```

### 🎯 Current Integration Status

**What's Actually Running**:
- ✅ **Original Plugin**: Installed in OpenCode (`opencode-openai-codex-auth`)
- ✅ **Nero Dashboard**: Updated to read from `~/.local/share/opencode/`
- ❌ **Nero Plugin**: Built but NOT installed (not needed!)

**Why Nero Plugin Isn't Installed**:
1. **Switching works via Nero Dashboard backend** (`oh-my-opencode-nero`)
2. **Original plugin handles auth** perfectly fine
3. **Auto-rotation** would require replacing original plugin
4. **Current setup is simpler**: Dashboard orchestrates, plugin authenticates

**If You Want Auto-Rotation in OpenCode**:
```bash
# Remove original
opencode plugin remove opencode-openai-codex-auth

# Install Nero edition
opencode plugin add /workspace/opencode-openai-codex-auth-nero

# Restart OpenCode
```

### 🔮 Future Possibilities

#### Option 1: Keep Current Architecture (Recommended)
- **Dashboard handles switching** via API endpoints
- **Original plugin handles auth** (stable, tested)
- **Nero plugin stays experimental** (for testing auto-rotation)

**Pros**:
- No risk to stable auth
- Easy to revert
- Dashboard has full control

**Cons**:
- No auto-rotation during OpenCode usage
- Manual switch required

#### Option 2: Replace with Nero Plugin
- **Install Nero plugin** in OpenCode
- **Auto-rotation during coding** sessions
- **Seamless failover** on limits

**Pros**:
- True auto-rotation
- Zero manual intervention
- 5x capacity automatically

**Cons**:
- Replaces stable plugin
- More complex debugging
- Needs thorough testing

#### Option 3: Hybrid Approach
- **Keep original plugin** for auth
- **Add rotation middleware** in OpenCode config
- **Dashboard monitors** and triggers switches

**Pros**:
- Best of both worlds
- Original plugin untouched
- Rotation via external trigger

**Cons**:
- More moving parts
- Requires OpenCode config changes

### 🧪 Testing Done

**Format Conversion**:
```bash
✅ Codex CLI → Normalized → OpenCode
✅ Account ID extraction: 49777986-7ebd-4336-bf00-220e50ec83e4
✅ Expires conversion: milliseconds → seconds
```

**Account Discovery**:
```bash
✅ Found 5 accounts (01, 02, 03, 04, 05)
✅ Valid tokens: 4 accounts
✅ Expired: 1 account (03)
✅ Email extraction from JWT
✅ Token status calculation
```

**Account Switching**:
```bash
✅ Switch 02 → 01: 48fe8ba6... → 49777986...
✅ Switch 01 → 04: 49777986... → 62e2af72...
✅ Active auth.json format: OpenCode ✅
✅ Google auth preserved: ✅
```

**Auto-Rotation**:
```bash
✅ Round-robin: 01 → 02 → 04 → 05
✅ Skips expired account (03)
✅ Rotation history tracked
✅ Timestamps recorded
```

### 📝 Key Learnings

1. **OpenCode uses `~/.local/share/opencode/auth.json`** - NOT `~/.codex/auth.json`
2. **Format matters**: Pool can be mixed, active must be OpenCode
3. **Google auth preservation**: Critical for users with both providers
4. **JWT expiry**: Stored in seconds in OpenCode, milliseconds in Codex CLI
5. **Account ID**: Different field names but same UUID value
6. **Rotation timing**: Must happen AFTER error, BEFORE retry

### 🐛 Known Issues / Gotchas

1. **Dashboard cache**: Restart Nero configurator after code changes
2. **Browser cache**: Hard refresh (Ctrl+F5) after switching
3. **Token expiry**: JWT exp is in seconds, Date.now() is in milliseconds
4. **Google auth**: Only preserved if reading existing active file
5. **Pool discovery**: Only finds directories with `auth.json` inside

### 📚 Related Files in Nero Dashboard

**Updated for OpenCode format**:
- `oh-my-opencode-nero/src/configurator/server.ts` - Account info endpoint
- `oh-my-opencode-nero/src/lib/openai-auth-pool.ts` - Pool manager (dashboard side)

**Changes made**:
- Path: `~/.codex/auth.json` → `~/.local/share/opencode/auth.json`
- Format: `authData.tokens.access_token` → `authData.openai.access`
- Pool: `~/.codex/auth/` → `~/.local/share/opencode/auth-pool/`
- Switching: Simple copy → Format conversion + merge

---

# AGENTS.md (Original Content Below)

This file provides coding guidance for AI agents (including Claude Code, Codex, and others) when working with code in this repository.

## Overview

This is an **opencode plugin** that enables OAuth authentication with OpenAI's ChatGPT Plus/Pro Codex backend. It allows users to access `gpt-5.2-codex`, `gpt-5.1-codex`, `gpt-5.1-codex-max`, `gpt-5.1-codex-mini`, `gpt-5.2`, and `gpt-5.1` models through their ChatGPT subscription instead of using OpenAI Platform API credits. Legacy GPT-5.0 models are automatically normalized to their GPT-5.1 equivalents.

**Key architecture principle**: 7-step fetch flow that intercepts opencode's OpenAI SDK requests, transforms them for the ChatGPT backend API, and handles OAuth token management.

## Build & Test Commands

```bash
# Build (compiles TypeScript + copies HTML file)
npm run build

# Type checking only (no build)
npm run typecheck

# Run all tests
npm test

# Watch mode for TDD
npm run test:watch

# Interactive test UI
npm run test:ui

# Coverage report
npm run test:coverage
```

**Important**: The build script has a critical step that copies `lib/oauth-success.html` to `dist/lib/`. This HTML file is required for the OAuth callback flow.

## Code Architecture

### Plugin Flow (index.ts)

The main entry point orchestrates a **7-step fetch flow**:

1. **Token Management**: Check token expiration, refresh if needed
2. **URL Rewriting**: Transform OpenAI Platform API URLs → ChatGPT backend API (`https://chatgpt.com/backend-api/codex/responses`)
3. **Request Transformation**:
   - Normalize model names (all variants → `gpt-5.2`, `gpt-5.2-codex`, `gpt-5.1`, `gpt-5.1-codex`, `gpt-5.1-codex-max`, `gpt-5.1-codex-mini`, `gpt-5`, `gpt-5-codex`, or `codex-mini-latest`)
   - Inject Codex system instructions from latest GitHub release
   - Apply reasoning configuration (effort, summary, verbosity)
   - Add CODEX_MODE bridge prompt (default) or tool remap message (legacy)
   - Filter OpenCode system prompts when in CODEX_MODE
   - Filter conversation history (remove `rs_*` IDs for stateless operation)
4. **Headers**: Add OAuth token + ChatGPT account ID
5. **Request Execution**: Send to Codex backend
6. **Response Logging**: Optional debug logging (ENABLE_PLUGIN_REQUEST_LOGGING=1)
7. **Response Handling**: Convert SSE to JSON (non-tool requests) or pass through

### Module Organization

**Core Plugin** (`index.ts`)
- Plugin definition and main fetch orchestration
- OAuth loader (extracts ChatGPT account ID from JWT)
- Configuration loading and CODEX_MODE determination

**Authentication** (`lib/auth/`)
- `auth.ts`: OAuth flow (PKCE, token exchange, JWT decoding, refresh)
- `server.ts`: Local HTTP server for OAuth callback (port 1455)
- `browser.ts`: Platform-specific browser opening

**Request Handling** (`lib/request/`)
- `fetch-helpers.ts`: 10 focused helper functions for main fetch flow
- `request-transformer.ts`: Body transformations (model normalization, reasoning config, input filtering)
- `response-handler.ts`: SSE to JSON conversion

**Prompts** (`lib/prompts/`)
- `codex.ts`: Fetches Codex instructions from GitHub (ETag-cached), tool remap message
- `codex-opencode-bridge.ts`: CODEX_MODE bridge prompt for CLI parity

**Configuration** (`lib/`)
- `config.ts`: Plugin config loading, CODEX_MODE determination
- `constants.ts`: All magic values, URLs, error messages
- `types.ts`: TypeScript type definitions
- `logger.ts`: Debug logging (controlled by env var)

### Key Design Patterns

**1. Stateless Operation**: Uses `store: false` + `include: ["reasoning.encrypted_content"]`
- Allows multi-turn conversations without server-side storage
- Encrypted reasoning content persists context across turns

**2. CODEX_MODE** (enabled by default):
- **Priority**: `CODEX_MODE` env var > `~/.opencode/openai-codex-auth-config.json` > default (true)
- When enabled: Filters out OpenCode system prompts, adds Codex-OpenCode bridge prompt with Task tool & MCP awareness
- When disabled: Uses legacy tool remap message
- Bridge prompt (~550 tokens): Tool mappings, available tools, working style, **Task tool/sub-agent awareness**, **MCP tool awareness**
- **Prompt verification**: Caches OpenCode's codex.txt from GitHub (ETag-based) to verify exact prompt removal, with fallback to text signature matching

**3. Configuration Merging**:
- Global options (`provider.openai.options`) + per-model options (`provider.openai.models[name].options`)
- Model-specific options override global
- Plugin defaults: `reasoningEffort: "medium"`, `reasoningSummary: "auto"`, `textVerbosity: "medium"`

**4. Model Normalization** (GPT-5.0 → GPT-5.1 migration):
- All `gpt-5.2-codex*` variants → `gpt-5.2-codex` (newest Codex model, supports xhigh)
- All `gpt-5.1-codex-max*` variants → `gpt-5.1-codex-max`
- All `gpt-5.1-codex*` variants → `gpt-5.1-codex`
- All `gpt-5.1-codex-mini*` variants → `gpt-5.1-codex-mini`
- All `gpt-5.2` variants → `gpt-5.2`
- All `gpt-5.1` variants → `gpt-5.1`
- **Legacy mappings** (GPT-5.0 being phased out):
  - `gpt-5-codex*` variants → `gpt-5.1-codex`
  - `gpt-5-codex-mini*` or `codex-mini-latest` → `gpt-5.1-codex-mini`
  - `gpt-5*` variants (including `gpt-5-mini`, `gpt-5-nano`) → `gpt-5.1`
- `minimal` effort auto-normalized to `low` for Codex families (including GPT-5.2 Codex) and clamped to `medium` (or `high` when requested) for Codex Mini

**5. Model-Specific Prompt Selection**:
- Different prompts for different model families (matching Codex CLI):
  - `gpt-5.2-codex*` → `gpt-5.2-codex_prompt.md` (117 lines, Codex CLI agent prompt)
  - `gpt-5.1-codex-max*` → `gpt-5.1-codex-max_prompt.md` (117 lines, frontend design guidelines)
  - `gpt-5.1-codex*`, `codex-*` → `gpt_5_codex_prompt.md` (105 lines, coding focus)
  - `gpt-5.2*` → `gpt_5_2_prompt.md` (GPT‑5.2 general family)
  - `gpt-5.1*` → `gpt_5_1_prompt.md` (368 lines, full behavioral guidance)
- `getModelFamily()` determines prompt selection based on normalized model

**6. Codex Instructions Caching**:
- Fetches from latest release tag (not main branch)
- ETag-based HTTP conditional requests per model family
- Separate cache files per family: `gpt-5.2-codex-instructions.md`, `codex-max-instructions.md`, `codex-instructions.md`, `gpt-5.2-instructions.md`, `gpt-5.1-instructions.md`
- Cache invalidation when release tag changes
- Falls back to bundled version if GitHub unavailable

## Development Patterns

### Adding New Configuration Options

1. Add to `ConfigOptions` interface in `lib/types.ts`
2. Update `transformRequestBody()` in `lib/request/request-transformer.ts`
3. Add tests in `test/request-transformer.test.ts`
4. Document in README.md configuration section

### Modifying Request Transformation

All request transformations go through `transformRequestBody()`:
- Input filtering: `filterInput()`, `filterOpenCodeSystemPrompts()`
- Message injection: `addCodexBridgeMessage()` or `addToolRemapMessage()`
- Reasoning config: `getReasoningConfig()` (follows Codex CLI defaults, not opencode defaults)
- Model config: `getModelConfig()` (merges global + per-model options)

### OAuth Flow Modifications

OAuth implementation follows OpenAI Codex CLI patterns:
- Client ID: `app_EMoamEEZ73f0CkXaXp7hrann`
- PKCE with S256 challenge
- Special params: `codex_cli_simplified_flow=true`, `originator=codex_cli_rs`
- Callback server on port 1455 (matches Codex CLI)

### Testing Strategy

- **191 comprehensive tests** covering all modules
- Test files mirror source structure (`test/auth.test.ts` ↔ `lib/auth/auth.ts`)
- Mock-heavy testing (no actual network calls or file I/O in tests)
- Focus on edge cases: token expiration, model normalization, input filtering, CODEX_MODE toggling

## Important Configuration Differences

This plugin **intentionally differs from opencode defaults** because it accesses ChatGPT backend API (not OpenAI Platform API):

| Setting | opencode Default | This Plugin Default | Reason |
|---------|-----------------|---------------------|--------|
| `reasoningEffort` | "high" (gpt-5) | "medium" (Codex Max defaults to "high") | Matches Codex CLI default and Codex Max capabilities |
| `textVerbosity` | "low" (gpt-5) | "medium" | Matches Codex CLI default |
| `reasoningSummary` | "detailed" | "auto" | Matches Codex CLI default |
| gpt-5-codex config | (excluded) | Full support | opencode excludes gpt-5-codex from auto-config |
| `store` | true | false | Required for ChatGPT backend |
| `include` | (not set) | `["reasoning.encrypted_content"]` | Required for stateless operation |

## File Paths & Locations

- **Plugin config**: `~/.opencode/openai-codex-auth-config.json`
- **Cache dir**: `~/.opencode/cache/`
  - `codex-instructions.md` (Codex CLI instructions from GitHub)
  - `codex-instructions-meta.json` (ETag + release tag for Codex instructions)
  - `opencode-codex.txt` (OpenCode system prompt from GitHub, for verification)
  - `opencode-codex-meta.json` (ETag for OpenCode prompt)
- **Debug logs**: `~/.opencode/logs/codex-plugin/` (when `ENABLE_PLUGIN_REQUEST_LOGGING=1`)
- **OAuth callback**: `http://localhost:1455/auth/callback`

## Environment Variables

- `CODEX_MODE`: Override config file (1=enable, 0=disable)
- `ENABLE_PLUGIN_REQUEST_LOGGING`: Enable detailed request logging (1=enable)

## TypeScript Configuration

- Target: ES2022
- Module: ES2022 with bundler resolution
- Output: `./dist/`
- Strict mode enabled
- Declaration files generated
- Source maps enabled
- Excludes: `test/`, `node_modules/`, `dist/`

## Dependencies

**Production**:
- `@openauthjs/openauth` (OAuth PKCE implementation)

**Development**:
- `@opencode-ai/plugin` (peer dependency)
- `vitest` (testing framework)
- TypeScript

**Zero external runtime dependencies** - only uses Node.js built-ins for file I/O, HTTP, crypto.
