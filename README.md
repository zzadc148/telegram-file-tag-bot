# telegram-file-tag-bot

一个部署在 Cloudflare Workers 上的 Telegram 私有频道文件归档索引机器人。  
用户把文件发送到私有频道后，机器人会弹出多层级标签菜单；确认标签后，机器人不会修改 Telegram 原始文件对象，而是把 metadata 和标签关系保存到 Workers KV，并发送一条带可搜索 hashtag 的索引消息，且该索引消息 reply 原文件消息，便于后续通过频道搜索快速回到原文件。

## 仓库描述

适合放在 GitHub 仓库描述中的一句话：

`Telegram private-channel file archive bot built on Cloudflare Workers, using Workers KV and hashtag index messages for searchable file retrieval.`

如果你想用中文版本：

`部署在 Cloudflare Workers 上的 Telegram 私有频道文件归档索引机器人，使用 Workers KV 和 hashtag 索引消息实现可搜索回溯。`

## 适用场景

- Telegram 私有频道文件归档
- 文件分类与多标签管理
- 通过频道内搜索 hashtag 找回文件
- 不依赖 Telegram 原生文件标签能力

## 核心工作方式

1. 用户把文件发送到 Telegram 私有频道
2. Worker 通过 webhook 接收 `channel_post`
3. 机器人提取文件 metadata 并写入 Workers KV
4. 机器人在频道中发送一条标签菜单消息，并 reply 原文件消息
5. 操作者通过 InlineKeyboard 选择标签
6. 确认后，机器人发送一条索引消息
7. 索引消息带 hashtag，并 reply 原文件消息
8. 用户未来通过频道搜索 hashtag 找到索引消息，再通过 reply 跳回原文件

## 默认初始化菜单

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

说明：

- `文件` 是目录节点，用于导航
- `项目`、`特殊` 是可选标签节点
- `文档 / pdf / 图片 / 音频 / 视频` 是 `文件` 下的可选标签节点

## 索引消息示例

```text
🏷 已归档
#项目 #pdf

文件名：合同.pdf
标签路径：
- root/项目
- root/文件/pdf
```

## 技术栈

- Runtime: Cloudflare Workers
- Language: JavaScript (ES modules)
- Storage: Cloudflare Workers KV
- Telegram integration: Telegram Bot API (webhook mode)
- Test runner: Vitest

## 项目结构

```text
.
|-- .dev.vars.example
|-- .gitignore
|-- README.md
|-- data
|   `-- default-tags-tree.json
|-- docs
|   |-- architecture.md
|   |-- complete-deployment-guide.md
|   |-- deployment-guide.md
|   |-- operator-manual.md
|   `-- setup-guide.md
|-- package-lock.json
|-- package.json
|-- src
|   |-- callback-codec.js
|   |-- callback-handler.js
|   |-- constants.js
|   |-- default-tags-tree.js
|   |-- hashtag-utils.js
|   |-- index-message.js
|   |-- index.js
|   |-- keyboard-builder.js
|   |-- kv-storage.js
|   |-- media-extractor.js
|   |-- session-state.js
|   |-- tag-tree.js
|   |-- telegram-api.js
|   `-- webhook-handler.js
|-- static
|   `-- index.html
|-- tests
|   |-- callback-handler.test.js
|   |-- hashtag-utils.test.js
|   |-- helpers
|   |   `-- mock-kv.js
|   |-- index-message.test.js
|   |-- keyboard-builder.test.js
|   |-- media-extractor.test.js
|   |-- session-state.test.js
|   |-- tag-tree.test.js
|   `-- webhook-handler.test.js
`-- wrangler.toml
```

## 部署教程

这份 README 就当作最短可执行部署教程。

### 第 1 步：安装依赖

```bash
npm install
```

### 第 2 步：准备 Telegram Bot

1. 打开 [@BotFather](https://t.me/BotFather)
2. 发送 `/newbot`
3. 创建机器人并记录 `BOT_TOKEN`
4. 先和机器人私聊一次，发送：

```text
/start
```

原因：

- 后续“新增标签节点”时，机器人需要给操作者发私聊提示
- 如果操作者从未与机器人对话，机器人无法主动私聊

### 第 3 步：准备 Telegram 私有频道

1. 创建或打开目标私有频道
2. 把机器人加入频道
3. 将机器人设为管理员
4. 至少授予以下权限：
   - 发送消息
   - 编辑消息

建议记录频道 ID，例如：

```text
-1001234567890
```

这个值后续配置到 `DEFAULT_CHANNEL_ID`。

### 第 4 步：登录 Cloudflare

```bash
npx wrangler login
npx wrangler whoami
```

### 第 5 步：创建 Workers KV

创建生产 namespace：

```bash
npx wrangler kv namespace create FILE_TAG_KV
```

创建预览 namespace：

```bash
npx wrangler kv namespace create FILE_TAG_KV --preview
```

然后把返回的 `id` 和 `preview_id` 填入 [wrangler.toml](./wrangler.toml)：

```toml
[[kv_namespaces]]
binding = "FILE_TAG_KV"
id = "YOUR_KV_NAMESPACE_ID"
preview_id = "YOUR_KV_PREVIEW_NAMESPACE_ID"
```

说明：

- `binding` 固定写 `FILE_TAG_KV`
- `id` 是生产 namespace ID
- `preview_id` 是预览 namespace ID

### 第 6 步：写入 Cloudflare secrets

依次执行：

```bash
npx wrangler secret put BOT_TOKEN
npx wrangler secret put WEBHOOK_SECRET
npx wrangler secret put ADMIN_TOKEN
npx wrangler secret put ALLOWED_OPERATOR_IDS
npx wrangler secret put DEFAULT_CHANNEL_ID
```

推荐说明：

- `BOT_TOKEN`: BotFather 返回的 token
- `WEBHOOK_SECRET`: 一段长随机字符串，用于校验 Telegram webhook
- `ADMIN_TOKEN`: 用于访问 `/api/files` 的 Bearer token
- `ALLOWED_OPERATOR_IDS`: 可操作菜单的 Telegram 用户 ID，多个用逗号分隔
- `DEFAULT_CHANNEL_ID`: 目标私有频道 ID

### 第 7 步：部署到 Cloudflare Workers

```bash
npx wrangler deploy
```

部署成功后会得到一个 Worker 地址，例如：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev
```

你的 webhook 地址就是：

```text
https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook
```

### 第 8 步：设置 Telegram webhook

```bash
curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://telegram-file-tag-bot.<subdomain>.workers.dev/webhook",
    "secret_token": "<YOUR_WEBHOOK_SECRET>",
    "allowed_updates": ["channel_post", "edited_channel_post", "callback_query", "message", "edited_message"]
  }'
```

### 第 9 步：验证 webhook 是否正常

```bash
curl "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getWebhookInfo"
```

你希望看到：

- `url` 正确指向 `/webhook`
- `pending_update_count` 不持续增长
- `last_error_message` 为空

### 第 10 步：初始化默认标签树

建议手动写入默认标签树到线上生产 KV：

```bash
npx wrangler kv key put --binding=FILE_TAG_KV tags_tree --path=./data/default-tags-tree.json --remote --preview false
```

如需验证：

```bash
npx wrangler kv key get --binding=FILE_TAG_KV tags_tree --remote --preview false
```

### 第 11 步：验证 Worker 健康状态

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/health"
```

预期返回类似：

```json
{
  "ok": true,
  "status": "healthy",
  "timestamp": "..."
}
```

### 第 12 步：测试私有频道上传文件

1. 在目标私有频道中发送一个文件
2. 建议先使用 `document` 类型，例如 zip、pdf、docx
3. 机器人应自动发送一条标签菜单消息
4. 该菜单消息必须 reply 原文件消息

### 第 13 步：测试新增标签节点

1. 在频道菜单进入 `root/文件`
2. 点击 `Add Child Node Here`
3. 打开与机器人的私聊
4. 发送：

```text
压缩包
```

5. 成功后菜单会自动刷新，新节点立即可选

### 第 14 步：测试确认标签

1. 在菜单中勾选多个标签，例如：
   - `项目`
   - `pdf`
2. 点击 `Confirm Tags`
3. 机器人会：
   - 更新 `file:<file_unique_id>`
   - 更新 `tag-index:<search_tag>`
   - 发送最终索引消息

### 第 15 步：测试频道内搜索 hashtag

1. 打开频道搜索
2. 搜索：

```text
#pdf
```

3. 搜索结果应命中索引消息
4. 打开索引消息并点击 reply 预览
5. Telegram 应回跳到原文件消息

## 管理接口

### 健康检查

```bash
GET /health
```

### 文件列表接口

```bash
GET /api/files
Authorization: Bearer <ADMIN_TOKEN>
```

示例：

```bash
curl "https://telegram-file-tag-bot.<subdomain>.workers.dev/api/files" \
  -H "Authorization: Bearer <ADMIN_TOKEN>"
```

## 本地调试

本项目正式运行目标是 Cloudflare Workers，本地运行仅用于调试。

如果需要本地调试：

```bash
cp .dev.vars.example .dev.vars
npx wrangler dev
```

## 测试

运行测试：

```bash
npm test
```

当前测试覆盖：

- callback parsing
- keyboard building
- tag tree traversal
- add child node logic
- hashtag normalization
- session helper logic
- document metadata extraction
- channel_post handling
- index message generation

## 常见问题

### 1. webhook 返回 401

原因通常是：

- `WEBHOOK_SECRET` 与 Telegram `secret_token` 不一致

### 2. webhook 返回 500

优先检查：

- `BOT_TOKEN` 是否已经通过 `wrangler secret put BOT_TOKEN` 写入当前 Worker
- Worker 改名后是否重新写入过 secrets
- 使用 `npx wrangler tail` 查看实时日志

### 3. 频道里没有菜单消息

优先检查：

- 机器人是否为频道管理员
- 是否有发送消息权限
- `DEFAULT_CHANNEL_ID` 是否配置正确

### 4. 点击按钮无响应

优先检查：

- `ALLOWED_OPERATOR_IDS` 是否包含当前用户
- 是否由非会话拥有者点击了按钮

### 5. 新增节点时机器人无法私聊

原因通常是：

- 操作者没有先给机器人发送 `/start`

### 6. `/api/files` 返回 401

原因通常是：

- 缺少 `Authorization: Bearer <ADMIN_TOKEN>`
- `ADMIN_TOKEN` 配置错误

## 补充文档

如果你需要更细的分文档说明，可继续看：

- [docs/setup-guide.md](./docs/setup-guide.md)
- [docs/deployment-guide.md](./docs/deployment-guide.md)
- [docs/complete-deployment-guide.md](./docs/complete-deployment-guide.md)
- [docs/architecture.md](./docs/architecture.md)
- [docs/operator-manual.md](./docs/operator-manual.md)
