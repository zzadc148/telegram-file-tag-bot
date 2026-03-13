import {
  BOT_MESSAGES,
  CALLBACK_ACTIONS,
  FILE_STATUSES,
  SESSION_MODES,
} from "./constants.js";
import { parseCallbackData as parseCallbackPayload } from "./callback-codec.js";
import { buildInlineKeyboard, buildMenuText } from "./keyboard-builder.js";
import { sendIndexMessage } from "./index-message.js";
import { addFileToTagIndex, getFileRecord, saveFileRecord } from "./kv-storage.js";
import {
  claimSessionActor,
  clearAwaitingNewNodeInput,
  getSession,
  markSessionConfirmed,
  setAwaitingNewNodeInput,
  updateSessionNavigation,
  updateSessionSelection,
} from "./session-state.js";
import {
  addChildNode,
  buildNodePath,
  ensureTagTree,
  getChildren,
  getNode,
  resolveSelectedTags,
} from "./tag-tree.js";
import {
  answerCallbackQuery,
  editMessageText,
  sendMessage,
} from "./telegram-api.js";

export function parseCallbackData(data) {
  return parseCallbackPayload(data);
}

function getAllowedOperatorIds(env) {
  return new Set(
    String(env.ALLOWED_OPERATOR_IDS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  );
}

function isUserAllowed(env, session, userId) {
  const allowedIds = getAllowedOperatorIds(env);
  if (allowedIds.size > 0 && !allowedIds.has(String(userId))) {
    return false;
  }

  if (!session.actor_user_id) {
    return true;
  }

  return String(session.actor_user_id) === String(userId);
}

function isChildNode(tree, parentId, nodeId) {
  return getChildren(tree, parentId).some((node) => node.id === nodeId);
}

async function renderSessionMenu(env, session, fileRecord, tree) {
  if (!session.control_message_id) {
    return;
  }

  try {
    await editMessageText(env, {
      chat_id: session.chat_id,
      message_id: session.control_message_id,
      text: buildMenuText(session, fileRecord),
      reply_markup: buildInlineKeyboard(session, tree),
    });
  } catch (error) {
    if (!String(error.message || "").includes("message is not modified")) {
      throw error;
    }
  }
}

async function answerSafely(env, callbackQueryId, text, showAlert = false) {
  try {
    const payload = {
      callback_query_id: callbackQueryId,
      show_alert: showAlert,
    };

    if (text) {
      payload.text = text;
    }

    await answerCallbackQuery(env, payload);
  } catch (error) {
    console.error("Failed to answer callback query", error);
  }
}

function assertNodeIsDirectory(tree, currentNodeId, nodeId) {
  if (!nodeId || !isChildNode(tree, currentNodeId, nodeId)) {
    throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
  }

  const node = getNode(tree, nodeId);
  if (node.selectable) {
    throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
  }

  return node;
}

function assertNodeIsSelectable(tree, currentNodeId, nodeId) {
  if (!nodeId || !isChildNode(tree, currentNodeId, nodeId)) {
    throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
  }

  const node = getNode(tree, nodeId);
  if (!node.selectable) {
    throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
  }

  return node;
}

async function handleNavigate(env, session, tree, nodeId) {
  const node = assertNodeIsDirectory(tree, session.current_node_id, nodeId);
  const navigationStack = [...session.navigation_stack, node.id];
  return updateSessionNavigation(
    env,
    session,
    node.id,
    navigationStack,
    buildNodePath(tree, node.id),
  );
}

async function handleToggle(env, session, tree, nodeId) {
  const node = assertNodeIsSelectable(tree, session.current_node_id, nodeId);
  const selectedNodeIds = session.selected_node_ids.includes(node.id)
    ? session.selected_node_ids.filter((id) => id !== node.id)
    : [...session.selected_node_ids, node.id];
  const selectedPaths = resolveSelectedTags(tree, selectedNodeIds).map((tag) => tag.path);

  return updateSessionSelection(env, session, selectedNodeIds, selectedPaths);
}

async function handleBack(env, session, tree) {
  if (session.navigation_stack.length <= 1) {
    return session;
  }

  const navigationStack = session.navigation_stack.slice(0, -1);
  const currentNodeId = navigationStack[navigationStack.length - 1];
  return updateSessionNavigation(
    env,
    session,
    currentNodeId,
    navigationStack,
    buildNodePath(tree, currentNodeId),
  );
}

async function handleAddChild(env, session, tree, nodeId, operatorId) {
  if (!nodeId || nodeId !== session.current_node_id) {
    throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
  }

  getNode(tree, nodeId);
  const updatedSession = await setAwaitingNewNodeInput(env, session, nodeId, operatorId);

  try {
    await sendMessage(env, {
      chat_id: operatorId,
      text: `${BOT_MESSAGES.NODE_NAME_PROMPT}\n父路径：${buildNodePath(tree, nodeId)}`,
    });
  } catch (error) {
    console.warn("Failed to DM operator for node creation", error);
  }

  return updatedSession;
}

async function handleConfirm(env, session, fileRecord, tree) {
  if (!session.selected_node_ids.length) {
    throw new Error(BOT_MESSAGES.NO_SELECTED_TAGS);
  }

  if (
    session.mode === SESSION_MODES.CONFIRMED ||
    (fileRecord.status === FILE_STATUSES.TAGGED && fileRecord.index_message_id)
  ) {
    const confirmedSession =
      session.mode === SESSION_MODES.CONFIRMED ? session : await markSessionConfirmed(env, session);
    return {
      session: confirmedSession,
      fileRecord,
      answerText: BOT_MESSAGES.ALREADY_CONFIRMED,
    };
  }

  const tags = resolveSelectedTags(tree, session.selected_node_ids);
  const preparedFileRecord = {
    ...fileRecord,
    tags,
    status: FILE_STATUSES.TAGGED,
    pending_session_id: null,
    updated_at: new Date().toISOString(),
  };
  const indexMessage = await sendIndexMessage(env, preparedFileRecord);

  preparedFileRecord.index_message_id = indexMessage.message_id;
  await saveFileRecord(env, preparedFileRecord);

  await Promise.all(
    tags.map((tag) => addFileToTagIndex(env, tag.search_tag, preparedFileRecord.file_unique_id)),
  );

  const confirmedSession = await markSessionConfirmed(env, session);
  return {
    session: confirmedSession,
    fileRecord: preparedFileRecord,
    answerText: BOT_MESSAGES.CONFIRM_SUCCESS,
  };
}

export async function handleCallbackQuery(env, callbackQuery) {
  const callbackQueryId = callbackQuery.id;

  try {
    const payload = parseCallbackData(callbackQuery.data);
    let session = await getSession(env, payload.sessionId);
    if (!session) {
      await answerSafely(env, callbackQueryId, BOT_MESSAGES.SESSION_EXPIRED, true);
      return;
    }

    if (!isUserAllowed(env, session, callbackQuery.from.id)) {
      await answerSafely(env, callbackQueryId, BOT_MESSAGES.UNAUTHORIZED, true);
      return;
    }

    if (!session.actor_user_id) {
      session = await claimSessionActor(env, session, callbackQuery.from.id);
    }

    const tree = await ensureTagTree(env);
    const fileRecord = await getFileRecord(env, session.file_unique_id);
    if (!fileRecord) {
      await answerSafely(env, callbackQueryId, BOT_MESSAGES.FILE_NOT_FOUND, true);
      return;
    }

    let nextSession = session;
    let nextFileRecord = fileRecord;
    let answerText = "";

    switch (payload.action) {
      case CALLBACK_ACTIONS.NAVIGATE:
        nextSession = await handleNavigate(env, session, tree, payload.nodeId);
        break;
      case CALLBACK_ACTIONS.TOGGLE:
        nextSession = await handleToggle(env, session, tree, payload.nodeId);
        break;
      case CALLBACK_ACTIONS.BACK:
        nextSession = await handleBack(env, session, tree);
        break;
      case CALLBACK_ACTIONS.ADD_CHILD:
        nextSession = await handleAddChild(env, session, tree, payload.nodeId, callbackQuery.from.id);
        answerText = BOT_MESSAGES.NODE_NAME_PROMPT;
        break;
      case CALLBACK_ACTIONS.REFRESH:
        answerText = "菜单已刷新。";
        break;
      case CALLBACK_ACTIONS.CONFIRM: {
        const result = await handleConfirm(env, session, fileRecord, tree);
        nextSession = result.session;
        nextFileRecord = result.fileRecord;
        answerText = result.answerText;
        break;
      }
      default:
        throw new Error(BOT_MESSAGES.INVALID_CALLBACK);
    }

    await renderSessionMenu(env, nextSession, nextFileRecord, tree);
    await answerSafely(env, callbackQueryId, answerText);
  } catch (error) {
    console.error("Callback handling failed", error);
    await answerSafely(env, callbackQueryId, error.message || BOT_MESSAGES.INVALID_CALLBACK, true);
  }
}

export async function refreshSessionAfterNodeCreation(env, session, fileRecord, tree) {
  const updatedSession = await clearAwaitingNewNodeInput(env, session);
  await renderSessionMenu(env, updatedSession, fileRecord, tree);
  return updatedSession;
}
