import { BOT_MESSAGES, FILE_STATUSES, SESSION_MODES } from "./constants.js";
import { handleCallbackQuery, refreshSessionAfterNodeCreation } from "./callback-handler.js";
import { buildInlineKeyboard, buildMenuText } from "./keyboard-builder.js";
import { getFileRecord, saveFileRecord, saveTagTree } from "./kv-storage.js";
import { extractMediaMetadata } from "./media-extractor.js";
import {
  createSession,
  getPendingSessionForUser,
  setSessionControlMessage,
} from "./session-state.js";
import { addChildNode, buildNodePath, ensureTagTree } from "./tag-tree.js";
import { sendMessage } from "./telegram-api.js";

function matchesDefaultChannel(env, chatId) {
  if (!env.DEFAULT_CHANNEL_ID) {
    return true;
  }

  return String(chatId) === String(env.DEFAULT_CHANNEL_ID);
}

function buildInitialFileRecord(media, existingRecord = null) {
  const now = new Date().toISOString();
  return {
    id: media.file_unique_id,
    file_id: media.file_id,
    file_unique_id: media.file_unique_id,
    file_name: media.file_name,
    media_type: media.media_type,
    mime_type: media.mime_type,
    chat_id: media.chat_id,
    message_id: media.message_id,
    tags: existingRecord?.tags || [],
    index_message_id: existingRecord?.index_message_id || null,
    pending_session_id: existingRecord?.pending_session_id || null,
    status: existingRecord?.status || FILE_STATUSES.PENDING_TAGS,
    created_at: existingRecord?.created_at || now,
    updated_at: now,
  };
}

async function sendUnsupportedMediaHint(env, message) {
  await sendMessage(env, {
    chat_id: message.chat.id,
    text: BOT_MESSAGES.UNSUPPORTED_MEDIA,
    reply_parameters: {
      message_id: message.message_id,
    },
  });
}

export async function handleChannelPost(env, message) {
  if (!matchesDefaultChannel(env, message.chat.id)) {
    console.warn("Ignoring post from unexpected channel", {
      expected: env.DEFAULT_CHANNEL_ID,
      actual: message.chat.id,
    });
    return { status: "ignored-channel" };
  }

  const media = extractMediaMetadata(message);
  if (!media) {
    await sendUnsupportedMediaHint(env, message);
    return { status: "unsupported-media" };
  }

  const tree = await ensureTagTree(env);
  const existingFileRecord = await getFileRecord(env, media.file_unique_id);

  if (existingFileRecord?.status === FILE_STATUSES.TAGGED && existingFileRecord.index_message_id) {
    return { status: "already-tagged", fileRecord: existingFileRecord };
  }

  const fileRecord = buildInitialFileRecord(media, existingFileRecord);
  await saveFileRecord(env, fileRecord);

  if (existingFileRecord?.pending_session_id) {
    return { status: "session-exists", fileRecord };
  }

  const actorUserId = message.from?.id || null;
  let session = await createSession(env, fileRecord, tree, actorUserId);
  const controlMessage = await sendMessage(env, {
    chat_id: message.chat.id,
    text: buildMenuText(session, fileRecord),
    reply_parameters: {
      message_id: message.message_id,
    },
    reply_markup: buildInlineKeyboard(session, tree),
  });

  session = await setSessionControlMessage(env, session, controlMessage.message_id);
  fileRecord.pending_session_id = session.session_id;
  fileRecord.updated_at = new Date().toISOString();
  await saveFileRecord(env, fileRecord);

  return {
    status: "menu-sent",
    fileRecord,
    session,
  };
}

async function replyPrivate(env, chatId, text) {
  return sendMessage(env, {
    chat_id: chatId,
    text,
  });
}

export async function handleIncomingMessage(env, message) {
  if (message.text === "/start") {
    await replyPrivate(env, message.chat.id, BOT_MESSAGES.START_HINT);
    return { status: "started" };
  }

  if (!message.from?.id) {
    return { status: "ignored" };
  }

  const session = await getPendingSessionForUser(env, message.from.id);
  if (!session) {
    await replyPrivate(env, message.chat.id, BOT_MESSAGES.NOTHING_PENDING);
    return { status: "no-pending-session" };
  }

  if (session.mode !== SESSION_MODES.AWAITING_NEW_NODE_INPUT || !session.pending_parent_node_id) {
    await replyPrivate(env, message.chat.id, BOT_MESSAGES.NOTHING_PENDING);
    return { status: "invalid-session-state" };
  }

  try {
    const tree = await ensureTagTree(env);
    const { tree: nextTree, node } = addChildNode(
      tree,
      session.pending_parent_node_id,
      message.text,
      true,
    );
    await saveTagTree(env, nextTree);

    const fileRecord = await getFileRecord(env, session.file_unique_id);
    if (!fileRecord) {
      await replyPrivate(env, message.chat.id, BOT_MESSAGES.FILE_NOT_FOUND);
      return { status: "file-missing" };
    }

    const refreshedSession = await refreshSessionAfterNodeCreation(env, session, fileRecord, nextTree);
    await replyPrivate(
      env,
      message.chat.id,
      `${BOT_MESSAGES.NODE_CREATED}\n新节点：${node.name}\n父路径：${buildNodePath(nextTree, node.parent_id)}`,
    );

    return {
      status: "node-created",
      session: refreshedSession,
      node,
    };
  } catch (error) {
    console.error("Failed to add child node", error);
    await replyPrivate(env, message.chat.id, `${BOT_MESSAGES.NODE_CREATE_FAILED}\n${error.message}`);
    return { status: "node-create-failed", error: error.message };
  }
}

export async function handleTelegramUpdate(env, update) {
  if (update.channel_post) {
    return handleChannelPost(env, update.channel_post);
  }

  if (update.edited_channel_post) {
    return handleChannelPost(env, update.edited_channel_post);
  }

  if (update.callback_query) {
    await handleCallbackQuery(env, update.callback_query);
    return { status: "callback-handled" };
  }

  if (update.message) {
    return handleIncomingMessage(env, update.message);
  }

  if (update.edited_message) {
    return handleIncomingMessage(env, update.edited_message);
  }

  return { status: "ignored-update" };
}
