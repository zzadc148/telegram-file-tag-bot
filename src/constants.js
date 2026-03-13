export const ROUTES = {
  ROOT: "/",
  HEALTH: "/health",
  WEBHOOK: "/webhook",
  FILES_API: "/api/files",
};

export const KEY_PREFIXES = {
  TAG_TREE: "tags_tree",
  FILE: "file:",
  SESSION: "session:",
  TAG_INDEX: "tag-index:",
  PENDING_INPUT: "pending-input:",
};

export const CALLBACK_ACTIONS = {
  NAVIGATE: "n",
  TOGGLE: "t",
  BACK: "b",
  CONFIRM: "c",
  ADD_CHILD: "a",
  REFRESH: "r",
};

export const SESSION_MODES = {
  SELECTING: "selecting",
  AWAITING_NEW_NODE_INPUT: "awaiting_new_node_input",
  CONFIRMED: "confirmed",
  EXPIRED: "expired",
};

export const SESSION_STATUSES = {
  ACTIVE: "active",
  CONFIRMED: "confirmed",
  EXPIRED: "expired",
};

export const FILE_STATUSES = {
  PENDING_TAGS: "pending_tags",
  TAGGED: "tagged",
};

export const CALLBACK_MAX_BYTES = 64;
export const SESSION_TTL_SECONDS = 24 * 60 * 60;
export const SUPPORTED_MEDIA_TYPES = ["document", "photo", "video", "audio"];
export const DEFAULT_ROOT_NODE_ID = "root";
export const TELEGRAM_SECRET_HEADER = "x-telegram-bot-api-secret-token";
export const MAX_FILES_API_PAGE_SIZE = 200;

export const BOT_MESSAGES = {
  UNSUPPORTED_MEDIA:
    "当前版本仅支持 document，另外也兼容 photo、video、audio。若要归档文件夹，请先压缩后以 document 发送。",
  SESSION_EXPIRED: "该标签会话已过期，请重新发送文件。",
  UNAUTHORIZED: "你无权操作这个标签菜单。",
  INVALID_CALLBACK: "无效操作，请刷新菜单后重试。",
  NO_SELECTED_TAGS: "请至少选择一个标签后再确认。",
  FILE_NOT_FOUND: "未找到对应文件记录，请重新发送文件。",
  TAG_TREE_MISSING: "标签树尚未初始化，已自动创建默认标签树，请重试。",
  NODE_NAME_PROMPT:
    "请在与机器人私聊中发送新节点名称。名称不能为空，且不能包含 / 。",
  NODE_CREATED: "新节点已创建，菜单已刷新。",
  NODE_CREATE_FAILED: "新增节点失败，请检查名称是否重复或格式非法。",
  CONFIRM_SUCCESS: "标签已确认并生成索引消息。",
  ALREADY_CONFIRMED: "该文件已经归档完成，无需重复确认。",
  NOTHING_PENDING: "当前没有等待输入的新节点任务。",
  START_HINT:
    "欢迎使用 telegram-file-tag-bot。请把文件发送到已授权的私有频道，再通过频道里的菜单完成标签选择。",
};
