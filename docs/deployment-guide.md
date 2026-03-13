# Deployment Guide

## 1. 安装 Node.js

建议使用 Node.js 20 或更高版本：

```bash
node -v
```

## 2. 安装 Wrangler

项目已经在 `package.json` 中声明 `wrangler`，直接安装依赖即可：

```bash
npm install
```

## 3. 登录 Cloudflare

```bash
npx wrangler whoami
```

如果尚未登录：

```bash
npx wrangler login
```

## 4. 创建 KV Namespace

生产 namespace：

```bash
npx wrangler kv namespace create FILE_TAG_KV
```

预览 namespace：

```bash
npx wrangler kv namespace create FILE_TAG_KV --preview
```

把输出的 `id` 和 `preview_id` 回填到 [wrangler.toml](./wrangler.toml)。

## 5. 绑定 KV

`wrangler.toml` 中应包含：

```toml
[[kv_namespaces]]
binding = "FILE_TAG_KV"
id = "YOUR_KV_NAMESPACE_ID"
preview_id = "YOUR_KV_PREVIEW_NAMESPACE_ID"
```

## 6. 设置 secrets

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put ALLOWED_OPERATOR_IDS
npx wrangler secret put DEFAULT_CHANNEL_ID
```

## 7. 部署 Worker

```bash
npx wrangler deploy
```

部署成功后会返回一个 `workers.dev` 地址，例如：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev
```

## 8. 设置 Telegram Webhook

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook",
    "secret_token": "<YOUR_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post", "callback_query", "message", "edited_message"]
  }'
```

## 9. 验证 webhook

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

重点确认：

- `url` 已指向你的 Worker `/webhook`
- `pending_update_count` 没有持续堆积
- `last_error_message` 为空

## 10. 初始化默认标签树

```bash
npx wrangler kv key put --binding=FILE_TAG_KV tags_tree --path=./data/default-tags-tree.json --remote --preview false
```

## 11. 远程验证

健康检查：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/health"
```

管理员接口：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/api/files" \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```
