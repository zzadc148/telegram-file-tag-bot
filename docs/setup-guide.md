# Setup Guide

## 1. 使用 BotFather 创建机器人

1. 在 Telegram 中打开 [@BotFather](https://t.me/BotFather)
2. 发送 `/newbot`
3. 输入机器人显示名
4. 输入机器人用户名，必须以 `bot` 结尾
5. 记录 BotFather 返回的 `BOT_TOKEN`

## 2. 获取 Bot Token

BotFather 创建成功后会返回如下形式的 token：

```text
123456789:AAExampleToken
```

部署前将其写入 Cloudflare Worker secret：

```bash
npx wrangler secret put BOT_TOKEN
```

## 3. 将机器人加入私有频道

1. 创建或打开一个 Telegram 私有频道
2. 进入频道设置
3. 选择“管理员”
4. 添加机器人账号
5. 至少授予以下权限：
   - 发布消息
   - 编辑消息

## 4. 让操作者先与机器人私聊一次

新增节点流程依赖 `message` update。Telegram 机器人无法主动向从未与其对话过的用户发送私聊消息，因此至少让操作者先发送一次 `/start`。

## 5. 获取私有频道 ID

常见方式：

1. 临时部署后观察 webhook 日志中的 `chat.id`
2. 发送一条测试消息到频道后查看 Worker 日志

私有频道 ID 通常形如：

```text
-1001234567890
```

将该值配置为 `DEFAULT_CHANNEL_ID` 可以限制机器人只处理指定频道。

## 6. 开启 webhook 模式

部署 Worker 后执行：

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<your-worker-domain>/webhook",
    "secret_token": "<YOUR_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post", "callback_query", "message", "edited_message"]
  }'
```

## 7. 推荐的环境变量 / secrets

- `BOT_TOKEN`: Telegram bot token
- `WEBHOOK_SECRET`: Telegram webhook secret token
- `ADMIN_TOKEN`: 访问 `/api/files` 的 Bearer token
- `ALLOWED_OPERATOR_IDS`: 可操作菜单的 Telegram 用户 ID 列表，逗号分隔
- `DEFAULT_CHANNEL_ID`: 指定唯一允许处理的频道 ID
