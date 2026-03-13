# Complete Deployment Guide

本指南按“从零开始，到真正上线可用”为目标编写。它不是本地调试文档，而是完整的 Cloudflare 正式部署流程。

## 一、最终交付结果

部署完成后，你会得到：

- 一个运行在 Cloudflare Workers 上的 Telegram webhook 服务
- 一个绑定到 Worker 的 Workers KV：`FILE_TAG_KV`
- 一个可处理 `channel_post`、`callback_query`、`message` 的机器人
- 一个能在私有频道中生成 hashtag 索引消息的归档系统

## 二、部署前提

你需要具备：

- 一个 Cloudflare 账号
- 一个 Telegram 账号
- Node.js 20 或更高版本
- npm
- 当前项目源码目录

先确认：

```bash
node -v
npx wrangler --version
```

## 三、准备 Telegram 机器人

### 1. 使用 BotFather 创建机器人

1. 打开 [@BotFather](https://t.me/BotFather)
2. 发送 `/newbot`
3. 输入机器人名称
4. 输入机器人用户名，必须以 `bot` 结尾
5. 记录返回的 `BOT_TOKEN`

### 2. 先与机器人私聊一次

发送：

```text
/start
```

原因：

- 新增子节点时，机器人需要私聊操作者
- 如果从未私聊过，机器人无法主动发消息

## 四、准备私有频道

1. 创建或打开目标 Telegram 私有频道
2. 把机器人加入频道并设为管理员
3. 至少授予“发送消息”和“编辑消息”权限
4. 记录频道 ID，例如：

```text
-1001234567890
```

这个值将被配置为 `DEFAULT_CHANNEL_ID`。

## 五、安装依赖

```bash
npm install
```

## 六、登录 Cloudflare

```bash
npx wrangler login
npx wrangler whoami
```

## 七、创建 Workers KV

### 1. 创建生产 namespace

```bash
npx wrangler kv namespace create FILE_TAG_KV
```

### 2. 创建预览 namespace

```bash
npx wrangler kv namespace create FILE_TAG_KV --preview
```

### 3. 写入 Wrangler 配置

打开 [wrangler.toml](../wrangler.toml)，将占位符改成真实值：

```toml
[[kv_namespaces]]
binding = "FILE_TAG_KV"
id = "YOUR_KV_NAMESPACE_ID"
preview_id = "YOUR_KV_PREVIEW_NAMESPACE_ID"
```

## 八、配置 Secrets

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put ALLOWED_OPERATOR_IDS
npx wrangler secret put DEFAULT_CHANNEL_ID
```

建议说明：

- `BOT_TOKEN`: BotFather 返回的 token
- `WEBHOOK_SECRET`: 一段长随机字符串
- `ADMIN_TOKEN`: 用于访问 `/api/files`
- `ALLOWED_OPERATOR_IDS`: 允许操作菜单的 Telegram 用户 ID
- `DEFAULT_CHANNEL_ID`: 目标私有频道 ID

## 九、部署到 Cloudflare Workers

```bash
npx wrangler deploy
```

部署成功后会得到类似：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev
```

## 十、验证 Worker 是否正常

健康检查：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/health"
```

管理员接口：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/api/files" \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

## 十一、设置 Telegram Webhook

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook",
    "secret_token": "<YOUR_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post", "callback_query", "message", "edited_message"]
  }'
```

验证：

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

重点检查：

- `url` 正确
- `pending_update_count` 不持续增长
- `last_error_message` 为空

## 十二、初始化默认标签树

建议手动写入默认标签树：

```bash
npx wrangler kv key put --binding=FILE_TAG_KV tags_tree --path=./data/default-tags-tree.json --remote --preview false
```

默认结构：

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

## 十三、第一次实测

### 1. 上传文件

在私有频道发送一个文件，建议先用：

- zip
- pdf
- docx

统一以 `document` 形式触发最稳。

### 2. 预期行为

Worker 收到 `channel_post` 后会：

1. 提取文件 metadata
2. 写入 `file:<file_unique_id>`
3. 创建 `session:<session_id>`
4. 发送一条 reply 原文件的标签菜单消息

## 十四、测试新增节点流程

1. 在频道菜单中进入 `root/文件`
2. 点击 `Add Child Node Here`
3. 在私聊中发送：

```text
压缩包
```

4. 预期结果：
   - `tags_tree` 新增节点
   - 频道菜单消息刷新
   - 新节点立即可选

## 十五、测试确认标签流程

1. 勾选多个标签，例如 `项目` 和 `pdf`
2. 点击 `Confirm Tags`
3. 预期结果：
   - 文件记录更新为 `tagged`
   - 写入 `index_message_id`
   - 更新 `tag-index:<search_tag>`
   - 频道出现索引消息

示例：

```text
🏷 已归档
#项目 #pdf

文件名：合同.pdf
标签路径：
- root/项目
- root/文件/pdf
```

## 十六、测试频道内搜索 hashtag

1. 在频道搜索 `#pdf`
2. 打开命中的索引消息
3. 点击 reply 预览
4. 确认能跳回原文件

## 十七、如何确认数据真的写进 KV

可通过管理接口：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/api/files" \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

也可直接列出 KV：

```bash
npx wrangler kv key list --binding=FILE_TAG_KV --prefix=file: --remote --preview false
npx wrangler kv key list --binding=FILE_TAG_KV --prefix=session: --remote --preview false
npx wrangler kv key list --binding=FILE_TAG_KV --prefix=tag-index: --remote --preview false
```

## 十八、常见问题

### 1. webhook 返回 401

- `WEBHOOK_SECRET` 与 `setWebhook` 时的 `secret_token` 不一致

### 2. 频道里没有出现标签菜单

- 机器人不是频道管理员
- 没有发送消息权限
- `DEFAULT_CHANNEL_ID` 配置错误

### 3. 点击按钮没反应

- `ALLOWED_OPERATOR_IDS` 未包含当前用户
- 其他人点击了不属于自己的 session 菜单

### 4. 新增节点时机器人无法私聊

- 操作者没有先发送 `/start`

### 5. `/api/files` 返回 401

- 未携带 `Authorization: Bearer <ADMIN_TOKEN>`
- `ADMIN_TOKEN` 配置错误
