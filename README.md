# mt — Meituan CLI

> **[中文文档](README.zh-CN.md)**

A TypeScript CLI for Meituan food delivery, designed for AI agent automation. Reverse-engineered H5 API + Playwright signing proxy for the full delivery workflow.

## Features

- **Search** — Search nearby restaurants by keyword
- **Menu** — Browse full restaurant menus with categories and SKUs
- **Cart** — Add items, view cart, calculate price via real API
- **Address** — List and switch delivery addresses
- **Dual Output** — Human-readable default, `--json` for agent consumption
- **H5guard Signing** — Automated mtgsig signing via headless Playwright

## Install

```bash
git clone https://github.com/juntaochi/meituan-cli.git
cd meituan-cli
npm install
npm link          # makes `mt` available globally
npx playwright install chromium   # required for API signing
```

Requires Node.js >= 22.

## Authentication

Meituan uses browser cookies for auth. Capture them from the H5 website:

1. Open https://h5.waimai.meituan.com in browser, log in
2. DevTools → Application → Cookies → copy the full cookie string
3. Login:

```bash
mt auth login --cookie 'wm_order_channel=default; token=AgHDH...; userId=...; uuid=...'
mt auth whoami    # verify
```

Credentials are stored in your OS keychain (not plaintext).

## Usage

### Address

```bash
mt waimai address list              # list saved addresses
mt waimai address set 公寓           # set active by label substring
```

### Search

```bash
mt waimai search 烧烤 --json        # search restaurants near active address
mt waimai search 火锅 --limit 5     # limit results
```

### Menu

```bash
mt waimai menu <restaurant-id> --json   # get categorized menu
```

### Cart

```bash
mt waimai cart add <spu-id> --restaurant <id> --sku <sku-id> --name "窑鸡" --price 39.9 --json
mt waimai cart view --restaurant <id> --json
mt waimai cart clear --restaurant <id> --json
```

### JSON Output

All commands support `--json`:

```bash
mt waimai search 火锅 --json
# {"ok": true, "schema_version": "1", "data": [{id, name, rating, distance, ...}]}
```

- JSON to stdout, human text to stderr
- Non-zero exit on errors
- Consistent `{ok, schema_version, data, error}` envelope

## How It Works

```
CLI Command
  → Service Layer (restaurant.ts, menu.ts, cart.ts)
    → Browser HTTP Client (Playwright headless Chromium)
      → H5guard.js signs request with mtgsig
        → fetch() to i.waimai.meituan.com API
```

- **Address commands**: Direct HTTP via `got` (no signing needed, instant)
- **Search/Menu/Cart**: Routed through Playwright browser proxy (~10s first call to start Chromium, ~2s subsequent)
- H5guard.js runs inside the browser, generates `mtgsig` header and `_token` param transparently

## Architecture

```
src/
├── commands/waimai.ts      # CLI commands (commander)
├── services/               # Business logic per feature
├── client/
│   ├── browser-http.ts     # Playwright-based HTTP client (signing)
│   ├── http.ts             # got-based HTTP client (no signing)
│   ├── api-client.ts       # Common interface
│   ├── endpoints.ts        # Confirmed API endpoints
│   └── types.ts            # Zod schemas for API responses
├── browser/proxy.ts        # Playwright browser lifecycle
├── signing/                # Signer interface + browser signer
├── auth/                   # Keychain credential storage
├── output/                 # Dual-mode formatter (human/JSON)
└── config/                 # Persistent config (address, device ID)
```

## Claude Code Integration

Copy the skill to let Claude Code use `mt` commands automatically:

```bash
cp -r .claude/skills/meituan-waimai ~/.claude/skills/
```

Claude will auto-detect when to use Meituan commands based on conversation context.

## Development

```bash
npm test              # 150 tests, 14 files
npm run dev -- --help # run without building
```

## Notes

- **Mainland China IP required** — Meituan API returns empty from non-China IPs
- **Cookie expires** — Re-login when you get auth errors
- **Real money risk** — Order placement touches real payment methods, use with caution

## License

MIT
