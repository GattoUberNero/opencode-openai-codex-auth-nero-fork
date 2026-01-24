# OpenCode OpenAI Codex Auth - Nero Edition 🚀

> **Multi-Account Management & Auto-Rotation for ChatGPT Plus/Pro Codex Access**

This is a **Nero-enhanced fork** of [opencode-openai-codex-auth](https://github.com/numman-ali/opencode-openai-codex-auth) by Numman Ali, adding powerful multi-account capabilities for power users.

## 🆕 What's New in Nero Edition (v5.0.0)

### ✨ Multi-Account Management
- **Account Pool Discovery**: Automatically detects all stored accounts in `~/.codex/auth/`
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
      "id": "01-luc1",
      "authPath": "~/.codex/auth/01-luc1/",
      "enabled": true
    },
    {
      "id": "02",
      "authPath": "~/.codex/auth/02/",
      "enabled": true
    }
  ],
  "activeAccount": "01-luc1",
  "autoRotate": true,
  "rotationStrategy": "round-robin"
}
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `accounts` | Array | `[]` | List of configured accounts |
| `activeAccount` | string | `null` | Currently active account ID |
| `autoRotate` | boolean | `true` | Enable automatic rotation on limits |
| `rotationStrategy` | string | `"round-robin"` | Strategy: `round-robin`, `least-used` |

## 🔧 Usage

### Via CLI (same as original)
```bash
opencode auth login  # Login with ChatGPT account
opencode auth status # Check current account status
```

### Via Nero Configurator
1. Open Nero configurator: `http://localhost:3027`
2. Navigate to **Providers → OpenAI**
3. View all accounts, switch between them, monitor status

## 🏗️ Architecture Changes

### New Modules
- **`lib/account-pool.ts`**: Multi-account pool manager
- **`lib/rotation.ts`**: Auto-rotation logic and strategies
- **`lib/config-nero.ts`**: Extended configuration handling

### Modified Modules
- **`index.ts`**: Enhanced fetch flow with rotation support
- **`lib/auth/auth.ts`**: Per-account token management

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
