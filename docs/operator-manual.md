# Operator Manual

本手册按“直接部署到 Cloudflare Workers”组织。本地运行不是必需步骤，只用于调试。

## Step 1. 准备 Telegram Bot

1. 打开 [@BotFather](https://t.me/BotFather)
2. 发送 `/newbot`
3. 创建机器人并记录 `BOT_TOKEN`
4. 打开机器人私聊窗口，发送一次 `/start`

说明：

- 后续“新增标签节点”时，机器人需要向操作者发送私聊提示
- 如果操作者从未与机器人说过话，机器人无法主动私聊

## Step 2. 准备私有频道

1. 创建或打开目标 Telegram 私有频道
2. 将机器人加入频道
3. 把机器人设为管理员
4. 至少授予以下权限：
   - 发送消息
   - 编辑消息

建议额外记录频道 ID，例如 `-1001234567890`，后续可配置为 `DEFAULT_CHANNEL_ID`。

## Step 3. 配置 Cloudflare Workers 和 KV

1. 安装依赖：

```bash
npm install
```

2. 登录 Cloudflare：

```bash
npx wrangler login
npx wrangler whoami
```

3. 创建 KV namespace：

```bash
npx wrangler kv namespace create FILE_TAG_KV
npx wrangler kv namespace create FILE_TAG_KV --preview
```

4. 把返回的 `id` / `preview_id` 填入 [wrangler.toml](../wrangler.toml)：

```toml
[[kv_namespaces]]
binding = "FILE_TAG_KV"
id = "YOUR_KV_NAMESPACE_ID"
preview_id = "YOUR_KV_PREVIEW_NAMESPACE_ID"
```

## Step 4. 配置 Secrets

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put ALLOWED_OPERATOR_IDS
npx wrangler secret put DEFAULT_CHANNEL_ID
```

说明：

- `BOT_TOKEN`: BotFather 返回的 token
- `WEBHOOK_SECRET`: 一段长随机字符串，用于校验 Telegram webhook
- `ADMIN_TOKEN`: 访问 `/api/files` 的 Bearer token
- `ALLOWED_OPERATOR_IDS`: 可操作菜单的 Telegram 用户 ID
- `DEFAULT_CHANNEL_ID`: 允许机器人处理的唯一频道 ID

## Step 5. 部署到 Cloudflare Workers

```bash
npx wrangler deploy
```

部署成功后会得到一个 Worker 地址，例如：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev
```

对应 webhook 地址：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook
```

## Step 6. 设置 Telegram Webhook

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook",
    "secret_token": "<YOUR_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post", "callback_query", "message", "edited_message"]
  }'
```

然后验证：

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

## Step 7. 初始化默认标签树

```bash
npx wrangler kv key put --binding=FILE_TAG_KV tags_tree --path=./data/default-tags-tree.json --remote --preview false
```

## Step 8. 上传文件并触发标签菜单

1. 在目标私有频道发送一个 `document`
2. Worker 收到 `channel_post`
3. 机器人发送 reply 原文件的标签菜单消息

默认初始菜单：

```text
root
├─ 项目
├─ 文件
│  ├─ 文档
│  ├─ pdf
│  ├─ 图片
│  ├─ 音频
│  └─ 视频
└─ 特殊
```

## Step 9. 新增标签节点

1. 在频道菜单中导航到目标父目录
2. 点击 `Add Child Node Here`
3. 打开与机器人的私聊
4. 发送新节点名称，例如：

```text
压缩包
```

5. 节点会被写入 `tags_tree`，菜单自动刷新

## Step 10. 确认标签并生成索引消息

1. 在菜单中选择一个或多个标签
2. 点击 `Confirm Tags`
3. Worker 会：
   - 把标签写入 `file:<file_unique_id>`
   - 更新 `tag-index:<search_tag>`
   - 发送一条 reply 原文件的索引消息

索引消息示例：

```text
🏷 已归档
#项目 #pdf

文件名：合同.pdf
标签路径：
- root/项目
- root/文件/pdf
```

## Step 11. 在私有频道搜索 hashtag

1. 打开频道搜索
2. 输入索引消息中的任意 hashtag，例如：

```text
#pdf
```

3. 搜索结果会命中机器人发送的索引消息

## Step 12. 通过 reply 回到原文件

1. 打开索引消息
2. 点击 reply 预览
3. Telegram 会跳回原文件消息

## Optional. 本地运行仅用于调试

```bash
cp .dev.vars.example .dev.vars
npx wrangler dev
```
