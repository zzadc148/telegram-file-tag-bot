# Architecture

## 1. 系统结构

```text
Telegram Private Channel
        |
        | 1. 用户发送 document/photo/video/audio
        v
Cloudflare Worker /webhook
        |
        | 2. 提取 metadata
        | 3. 写入 FILE_TAG_KV(file:<file_unique_id>)
        | 4. 读取或初始化 tags_tree
        | 5. 发送标签菜单消息(reply 原文件)
        v
Telegram InlineKeyboard
        |
        | 6. callback_query 导航 / 多选 / 回退 / Confirm / Add Child
        v
Cloudflare Worker callback-handler
        |
        | 7a. Confirm -> 保存 tags + 反向索引 + 发送索引消息
        | 7b. Add Child -> 切换 session 到 awaiting_new_node_input
        v
Operator Private Chat with Bot
        |
        | 8. message 文本输入新节点名称
        v
Cloudflare Worker message handler
        |
        | 9. 写入 tags_tree 并刷新频道菜单
        v
Telegram Channel Index Message (reply 原文件)
```

## 2. 原文件消息与索引消息关系

- 原文件消息：用户发送到私有频道的 `document / photo / video / audio`
- 索引消息：机器人发送到同一频道，必须 `reply` 原文件消息
- 搜索路径：用户在频道搜索 hashtag，命中索引消息后通过 reply 桥梁回到原文件

## 3. 组件职责

- [src/index.js](../src/index.js): Worker 入口、HTTP 路由、管理员接口、健康检查
- [src/webhook-handler.js](../src/webhook-handler.js): Telegram update 分发
- [src/telegram-api.js](../src/telegram-api.js): 统一封装 Bot API
- [src/keyboard-builder.js](../src/keyboard-builder.js): 菜单文本与 InlineKeyboard 构建
- [src/callback-handler.js](../src/callback-handler.js): callback 状态机、权限和 confirm 幂等处理
- [src/kv-storage.js](../src/kv-storage.js): FILE_TAG_KV 读写封装
- [src/tag-tree.js](../src/tag-tree.js): 标签树校验、路径追踪、子节点新增
- [src/session-state.js](../src/session-state.js): session 生命周期与 TTL
- [src/media-extractor.js](../src/media-extractor.js): 提取标准化文件 metadata
- [src/hashtag-utils.js](../src/hashtag-utils.js): hashtag 规范化和格式化
- [src/index-message.js](../src/index-message.js): 索引消息文本构建与发送

## 4. 默认标签树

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

节点设计：

- `root`: 根节点，不可选
- `文件`: 目录节点，仅用于导航
- `项目`、`特殊`: 可选标签节点
- `文档 / pdf / 图片 / 音频 / 视频`: `文件` 下的可选标签节点

## 5. 事件流

### channel_post

1. 检查 `DEFAULT_CHANNEL_ID`
2. 提取文件 metadata
3. 初始化或读取 `tags_tree`
4. 写入 `file:<file_unique_id>`
5. 创建 `session:<session_id>`
6. 发送 reply 原文件的标签菜单消息

### callback_query

1. 解析短编码 `callback_data`
2. 读取 session 和 file record
3. 验证操作者权限
4. 执行 `navigate / toggle / back / refresh / add child / confirm`
5. 编辑频道里的菜单消息
6. 调用 `answerCallbackQuery`

### message

1. 从 `pending-input:<user_id>` 找到等待输入的 session
2. 校验节点名称
3. 更新 `tags_tree`
4. 把 session 恢复成 `selecting`
5. 刷新频道菜单消息

## 6. KV Schema

### 标签树

Key: `tags_tree`

### 文件记录

Key: `file:<file_unique_id>`

关键字段：

- `file_id`
- `file_unique_id`
- `file_name`
- `media_type`
- `mime_type`
- `chat_id`
- `message_id`
- `tags`
- `index_message_id`
- `pending_session_id`
- `status`

### Session

Key: `session:<session_id>`

关键字段：

- `current_node_id`
- `current_path`
- `selected_node_ids`
- `selected_paths`
- `navigation_stack`
- `mode`
- `pending_parent_node_id`
- `actor_user_id`

### 反向索引

Key: `tag-index:<search_tag>`

示例：

```json
{
  "tag": "pdf",
  "files": ["AbCdEf123", "GhIjKl456"]
}
```

## 7. hashtag 规范化策略

规则实现位于 [src/hashtag-utils.js](../src/hashtag-utils.js)：

- 使用 Unicode NFKC 归一化
- 去除空格、斜杠、下划线、连字符
- 移除不适合 hashtag 的特殊字符
- 含中文时尽量保留原样可读性
- 纯 ASCII 标签统一转小写

示例：

- `项目 -> 项目`
- `产品 设计 -> 产品设计`
- `UI/UX -> uiux`
- `待 审 -> 待审`

## 8. callback_data 编码策略

为满足 Telegram `<= 64 bytes` 限制，使用短编码：

- `n:<sid>:<nid>` navigate
- `t:<sid>:<nid>` toggle
- `b:<sid>` back
- `c:<sid>` confirm
- `a:<sid>:<nid>` add child
- `r:<sid>` refresh

解析逻辑位于 [src/callback-codec.js](../src/callback-codec.js)。

## 9. Session 模型

- Worker 保持无状态
- 所有菜单进度都写入 KV
- session TTL 默认 24 小时
- 操作者首次点击菜单时会“认领” session
- 如果配置了 `ALLOWED_OPERATOR_IDS`，仅白名单用户可以操作

## 10. 幂等性设计

- `channel_post` 以 `file_unique_id` 为主键，避免重复创建文件记录
- 文件记录中的 `pending_session_id` 降低 webhook 重试导致的重复菜单概率
- `confirm` 前检查 `file.status === tagged && index_message_id`
- 所有 callback 都调用 `answerCallbackQuery`
- session 完成后切换为 `confirmed`
