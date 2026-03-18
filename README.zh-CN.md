# mt — 美团外卖命令行工具

> **[English](README.md)**

美团外卖命令行工具，专为 AI Agent 自动化设计。通过逆向 H5 API + Playwright 签名代理实现完整外卖流程。

## 功能

- **搜索** — 按关键词搜索附近餐厅
- **菜单** — 浏览完整餐厅菜单，含分类与 SKU
- **购物车** — 添加商品、查看购物车、通过真实 API 计算价格
- **地址** — 查看并切换配送地址
- **双输出模式** — 默认人类可读，`--json` 供 Agent 消费
- **H5guard 签名** — 通过无头 Playwright 自动完成 mtgsig 签名

## 安装

```bash
git clone https://github.com/juntaochi/meituan-cli.git
cd meituan-cli
npm install
npm link          # 全局注册 mt 命令
npx playwright install chromium   # API 签名必需
```

需要 Node.js >= 22。

## 认证

美团使用浏览器 Cookie 认证。从 H5 网站获取：

1. 在浏览器中打开 https://h5.waimai.meituan.com 并登录
2. 开发者工具 → Application → Cookies → 复制完整 Cookie 字符串
3. 登录：

```bash
mt auth login --cookie 'wm_order_channel=default; token=AgHDH...; userId=...; uuid=...'
mt auth whoami    # 验证登录状态
```

凭证存储在系统钥匙串中（非明文）。

## 使用方法

### 地址

```bash
mt waimai address list              # 查看已保存地址
mt waimai address set 公寓           # 按标签子串设置当前地址
```

### 搜索

```bash
mt waimai search 烧烤 --json        # 搜索当前地址附近餐厅
mt waimai search 火锅 --limit 5     # 限制结果数
```

### 菜单

```bash
mt waimai menu <restaurant-id> --json   # 获取分类菜单
```

### 购物车

```bash
mt waimai cart add <spu-id> --restaurant <id> --sku <sku-id> --name "窑鸡" --price 39.9 --json
mt waimai cart view --restaurant <id> --json
mt waimai cart clear --restaurant <id> --json
```

### JSON 输出

所有命令支持 `--json`：

```bash
mt waimai search 火锅 --json
# {"ok": true, "schema_version": "1", "data": [{id, name, rating, distance, ...}]}
```

- JSON 输出到 stdout，人类文本输出到 stderr
- 出错时非零退出码
- 统一的 `{ok, schema_version, data, error}` 响应信封格式

## 工作原理

```
命令行指令
  → 服务层 (restaurant.ts, menu.ts, cart.ts)
    → 浏览器 HTTP 客户端 (Playwright headless Chromium)
      → H5guard.js 签名请求 (mtgsig)
        → fetch() 请求 i.waimai.meituan.com API
```

- **地址命令**：通过 `got` 直接请求（无需签名，即时响应）
- **搜索/菜单/购物车**：通过 Playwright 浏览器代理（首次约 10s 启动 Chromium，后续约 2s）
- H5guard.js 在浏览器内运行，透明生成 `mtgsig` 头和 `_token` 参数

## 架构

```
src/
├── commands/waimai.ts      # 命令行入口 (commander)
├── services/               # 各功能业务逻辑
├── client/
│   ├── browser-http.ts     # Playwright HTTP 客户端（签名）
│   ├── http.ts             # got HTTP 客户端（无签名）
│   ├── api-client.ts       # 通用接口
│   ├── endpoints.ts        # 已确认的 API 端点
│   └── types.ts            # API 响应 Zod 类型
├── browser/proxy.ts        # Playwright 浏览器生命周期
├── signing/                # 签名接口 + 浏览器签名器
├── auth/                   # 钥匙串凭证存储
├── output/                 # 双模式格式化（人类/JSON）
└── config/                 # 持久化配置（地址、设备 ID）
```

## Claude Code 集成

复制技能文件，让 Claude Code 自动使用 `mt` 命令：

```bash
cp -r .claude/skills/meituan-waimai ~/.claude/skills/
```

Claude 会根据对话上下文自动检测何时使用美团命令。

## 开发

```bash
npm test              # 150 个测试，14 个文件
npm run dev -- --help # 免编译运行
```

## 注意事项

- **需要中国大陆 IP** — 美团 API 在境外 IP 下返回空结果
- **Cookie 会过期** — 出现认证错误时重新登录
- **真实交易风险** — 下单涉及真实支付方式，请谨慎使用

## 许可证

MIT
