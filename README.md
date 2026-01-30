# OpenCode OpenAI Codex Auth - Nero Edition 🚀

> **Multi-Account Management & Auto-Rotation for ChatGPT Plus/Pro Codex Access**

---

## 🔥 NERO EDITION - QUICK CONTEXT

**Fork Date**: 2026-01-24  
**Base Version**: [opencode-openai-codex-auth](https://github.com/numman-ali/opencode-openai-codex-auth) v4.4.0  
**Nero Version**: v5.0.0  
**Status**: ⚠️ **Experimental** - Built but not installed in OpenCode  

### 🎯 Why This Fork Exists

**Problem**: ChatGPT Plus/Pro has usage limits. When you hit the limit, you're blocked.  
**Solution**: Use multiple ChatGPT Plus accounts and auto-rotate when limits hit.  
**Result**: 5 accounts = 5× capacity, zero downtime.

### 📦 What's Actually Running

| Component | Status | Purpose |
|-----------|--------|---------|
| **Original Plugin** | ✅ Installed | Handles OAuth auth in OpenCode |
| **Nero Plugin** | ⚠️ Built, not installed | Experimental auto-rotation |
| **Nero Dashboard** | ✅ Running | Manual account switching UI |

**Current Setup**: Dashboard switches accounts, original plugin handles auth.  
**Future Option**: Install Nero plugin for auto-rotation during coding.

### 🏗️ What Was Added

#### New Files (658 lines total):
1. **`lib/account-pool.ts`** (458 lines)
   - Multi-account pool manager
   - Auto-discovery from `~/.local/share/opencode/auth-pool/`
   - Round-robin & least-used rotation strategies
   - Rotation history tracking

2. **`lib/auth-format-adapter.ts`** (200 lines)
   - Universal format converter (Codex CLI ↔ OpenCode)
   - Auto-detects format, converts seamlessly
   - Preserves Google OAuth when switching

#### Modified Files:
- **`index.ts`**: Added pool manager initialization
- **`lib/request/fetch-helpers.ts`**: Auto-rotation on 429 errors
- **`lib/types.ts`**: Extended types for multi-account

### 🔧 Key Technical Decisions

#### Auth File Formats - Critical Understanding

**Two formats exist in the wild**:

| Format | Location | Structure |
|--------|----------|-----------|
| **Codex CLI** | From `openai/codex` | `tokens.access_token`, `last_refresh` (ms) |
| **OpenCode** | From this plugin | `openai.access`, `expires` (seconds) |

**Why it matters**:
- Users may have auth files from Codex CLI
- Users may have auth files from OpenCode
- Plugin must read **both**, write **OpenCode format**
- Switching must preserve Google OAuth

**Solution**: `auth-format-adapter.ts` handles all conversions automatically.

#### File Locations

```
~/.local/share/opencode/
├── auth.json                    # ACTIVE account (OpenCode format)
└── auth-pool/                   # Pool of ALL accounts
    ├── 01/auth.json            # Can be ANY format
    ├── 02/auth.json            # Mixed formats OK!
    ├── 03/auth.json
    ├── 04/auth.json
    └── 05/auth.json
```

**NOT** `~/.codex/auth/` - that's old location!

### 🧪 Testing Results

All features tested and working:

```bash
✅ Format detection: Codex CLI vs OpenCode
✅ Format conversion: Bidirectional, lossless
✅ Account discovery: 5 accounts found
✅ Account switching: 01 → 02 → 04 → 05
✅ Token status: Valid/expired detection
✅ Google auth: Preserved during switch
✅ Auto-rotation: Round-robin working
✅ Rotation history: Tracked with timestamps
```

### 🚀 How to Use

#### Option 1: Dashboard Switching (Current, Recommended)

1. Open Nero dashboard: `http://localhost:3027`
2. Go to **Providers → OpenAI**
3. Click account, click "Switch"
4. Done! ✅

**Pros**: Simple, stable, visual  
**Cons**: Manual switching required

#### Option 2: Install Nero Plugin (Future, Auto-Rotation)

```bash
# Remove original
opencode plugin remove opencode-openai-codex-auth

# Install Nero edition
opencode plugin add /workspace/opencode-openai-codex-auth-nero

# Restart OpenCode
```

**Pros**: Auto-rotation during coding, zero intervention  
**Cons**: Replaces stable plugin, needs testing

### 📊 Architecture Comparison

#### Before (Original Plugin):
```
User → OpenCode → Original Plugin → Codex Backend
                       ↓
                  Single account
                  Manual switch = logout + login
```

#### After (Nero Edition):
```
User → OpenCode → Original Plugin → Codex Backend
                       ↓                    ↓
                  Single account      429 Error?
                       ↑                    ↓
                  Dashboard ←──────── Auto-rotate
                       ↓                    ↓
                  Pool Manager ←──── Next account
                       ↓
              ~/.local/share/opencode/auth-pool/
```

### 🔮 Future Enhancements

**Possible improvements**:
- [ ] Usage tracking per account
- [ ] Smart rotation (avoid recently-limited accounts)
- [ ] Account health monitoring
- [ ] Automatic token refresh across pool
- [ ] Integration with OpenCode CLI
- [ ] Web UI for pool management (already in Nero dashboard!)

### 🐛 Known Limitations

1. **No auto-rotation in OpenCode** (unless Nero plugin installed)
2. **Manual pool setup** (no auto-account-creation)
3. **Format detection** relies on field names (robust but not foolproof)
4. **Token expiry** must be manually refreshed per account
5. **Google auth** only preserved if exists in active file

### 📝 Related Changes

**Nero Dashboard Updated** (`oh-my-opencode-nero`):
- `src/configurator/server.ts`: Account info endpoint
- `src/lib/openai-auth-pool.ts`: Pool manager (dashboard side)

**Changes**:
- Path: `~/.codex/auth.json` → `~/.local/share/opencode/auth.json`
- Format: Codex CLI → OpenCode conversion
- Switching: Copy → Convert + merge

---

## 🆕 What's New in Nero Edition (v5.0.0)

### ✨ Multi-Account Management
- **Account Pool Discovery**: Automatically detects all stored accounts
- **Live Account Switching**: Change accounts without restarting OpenCode
- **Per-Account Token Management**: Independent OAuth token lifecycle for each account

### 🔄 Auto-Rotation on Limits
- **Smart Limit Detection**: Catches `usage_limit_reached` errors
- **Automatic Failover**: Seamlessly switches to next available account
- **Round-Robin Strategy**: Distributes load across multiple accounts
- **Configurable Behavior**: Control auto-rotation via config

### 📊 Integration with Nero Configurator
- **Account Dashboard**: Visual overview of all accounts
- **Token Status**: Real-time expiry and validity indicators
- **Usage Tracking**: Monitor consumption across accounts (when available)

## 🎯 Original Features (Inherited)

All the great features from the original plugin:
- ✅ ChatGPT Plus/Pro OAuth authentication
- ✅ Access to GPT-5.2, GPT-5.1-codex, GPT-o4.1
- ✅ No API credits required
- ✅ Usage-aware error messaging
- ✅ Automatic token refresh

## 📦 Installation

```bash
npm install -g opencode-openai-codex-auth-nero
```

Or use directly with OpenCode:
```bash
opencode plugin add opencode-openai-codex-auth-nero
```

## ⚙️ Configuration

The Nero edition adds new configuration options:

### Multi-Account Config (`~/.opencode/openai-codex-auth-nero-config.json`)

```json
{
  "accounts": [
    {
      "id": "01",
      "authPath": "~/.local/share/opencode/auth-pool/01/",
      "enabled": true,
      "displayName": "Personal Account"
    },
    {
      "id": "02",
      "authPath": "~/.local/share/opencode/auth-pool/02/",
      "enabled": true,
      "displayName": "Work Account"
    }
  ],
  "activeAccount": "01",
  "autoRotate": true,
  "rotationStrategy": "round-robin",
  "authPoolPath": "~/.local/share/opencode/auth-pool"
}
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `accounts` | Array | `[]` | List of configured accounts |
| `activeAccount` | string | `null` | Currently active account ID |
| `autoRotate` | boolean | `true` | Enable automatic rotation on limits |
| `rotationStrategy` | string | `"round-robin"` | Strategy: `round-robin`, `least-used`, `manual` |
| `authPoolPath` | string | `~/.local/share/opencode/auth-pool` | Path to account pool |

## 🔧 Usage

### Via CLI (same as original)
```bash
opencode auth login  # Login with ChatGPT account
opencode auth status # Check current account status
```

**Smart URL Parsing**: When prompted to paste the authorization code, you can paste:
- The full callback URL (e.g., `http://localhost:1455/auth/callback?code=abc123&state=xyz789`)
- A nested redirect URL (e.g., `http://localhost:8085/login?redirect=/auth/callback?state=xyz%26code=abc123`)
- Just the authorization code (e.g., `abc123def456ghi789`)
- The query string format (e.g., `code=abc123&state=xyz789`)
- The legacy `code#state` format (e.g., `abc123#xyz789`)

The plugin will automatically extract the authorization code from any of these formats.

### Via Nero Configurator
1. Open Nero configurator: `http://localhost:3027`
2. Navigate to **Providers → OpenAI**
3. View all accounts, switch between them, monitor status

### Programmatic Switching

```typescript
import { initializePoolManager, getPoolManager } from 'opencode-openai-codex-auth-nero';

// Initialize
await initializePoolManager();
const manager = getPoolManager();

// Get all accounts
const accounts = await manager.getAllAccounts();

// Switch account
await manager.switchAccount('02', 'manual');

// Auto-rotate
await manager.rotateAccount('usage_limit');

// Get rotation history
const history = manager.getRotationHistory();
```

## 🏗️ Architecture Changes

### New Modules
- **`lib/account-pool.ts`**: Multi-account pool manager
- **`lib/auth-format-adapter.ts`**: Universal format converter
- **`lib/types.ts`**: Extended type definitions

### Modified Modules
- **`index.ts`**: Enhanced fetch flow with rotation support
- **`lib/request/fetch-helpers.ts`**: Auto-rotation on errors

### Integration Points

```
┌─────────────────┐
│  OpenCode CLI   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────────┐
│ Original Plugin │◄─────┤ Nero Dashboard   │
│   (Auth Only)   │      │ (Switching UI)   │
└────────┬────────┘      └────────┬─────────┘
         │                        │
         ▼                        ▼
┌─────────────────┐      ┌──────────────────┐
│ Codex Backend   │      │ AccountPoolMgr   │
│  (ChatGPT API)  │      │ (Multi-Account)  │
└─────────────────┘      └──────────────────┘
```

## 🤝 Credits

- **Original Plugin**: [Numman Ali](https://github.com/numman-ali/opencode-openai-codex-auth)
- **Nero Enhancements**: Lucas Toma ([GattoUberNero](https://github.com/GattoUberNero))

## 📄 License

MIT (same as original)

## 🔗 Links

- **Original Plugin**: https://github.com/numman-ali/opencode-openai-codex-auth
- **Nero Edition**: https://github.com/GattoUberNero/opencode-openai-codex-auth-nero
- **Nero Configurator**: https://github.com/GattoUberNero/oh-my-opencode-nero

---

**Made with ❤️ for the OpenCode community**
