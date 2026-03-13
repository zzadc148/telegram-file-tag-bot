import { CALLBACK_ACTIONS, SESSION_MODES } from "./constants.js";
import { encodeCallbackData } from "./callback-codec.js";
import { getChildren } from "./tag-tree.js";

function formatSelectedTags(session) {
  if (!session.selected_paths?.length) {
    return "（未选择）";
  }

  return session.selected_paths.map((path) => `- ${path}`).join("\n");
}

export function buildMenuText(session, fileRecord) {
  const lines = [
    "🏷 文件标签菜单",
    "",
    `文件名：${fileRecord.file_name || "未命名文件"}`,
    `媒体类型：${fileRecord.media_type}`,
    `当前路径：${session.current_path}`,
    "",
    "当前已选标签：",
    formatSelectedTags(session),
  ];

  if (session.mode === SESSION_MODES.AWAITING_NEW_NODE_INPUT && session.pending_parent_node_id) {
    lines.push("", "状态：等待新增节点名称输入");
  }

  if (session.mode === SESSION_MODES.CONFIRMED) {
    lines.push("", "状态：已确认并完成归档");
  }

  return lines.join("\n");
}

export function buildInlineKeyboard(session, tree) {
  if (session.mode === SESSION_MODES.CONFIRMED) {
    return { inline_keyboard: [] };
  }

  const rows = [];
  const children = getChildren(tree, session.current_node_id);

  for (const node of children) {
    if (node.selectable) {
      const checked = session.selected_node_ids.includes(node.id) ? "[x]" : "[ ]";
      rows.push([
        {
          text: `${checked} ${node.name}`,
          callback_data: encodeCallbackData(CALLBACK_ACTIONS.TOGGLE, session.session_id, node.id),
        },
      ]);
    } else {
      rows.push([
        {
          text: `📁 ${node.name}`,
          callback_data: encodeCallbackData(CALLBACK_ACTIONS.NAVIGATE, session.session_id, node.id),
        },
      ]);
    }
  }

  const actionRow = [];
  if (session.navigation_stack.length > 1) {
    actionRow.push({
      text: "⬅ Back",
      callback_data: encodeCallbackData(CALLBACK_ACTIONS.BACK, session.session_id),
    });
  }

  actionRow.push({
    text: "🔄 Refresh",
    callback_data: encodeCallbackData(CALLBACK_ACTIONS.REFRESH, session.session_id),
  });
  rows.push(actionRow);

  rows.push([
    {
      text: "➕ Add Child Node Here",
      callback_data: encodeCallbackData(
        CALLBACK_ACTIONS.ADD_CHILD,
        session.session_id,
        session.current_node_id,
      ),
    },
  ]);

  rows.push([
    {
      text: "✅ Confirm Tags",
      callback_data: encodeCallbackData(CALLBACK_ACTIONS.CONFIRM, session.session_id),
    },
  ]);

  return { inline_keyboard: rows };
}
