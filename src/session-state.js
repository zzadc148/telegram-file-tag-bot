import {
  DEFAULT_ROOT_NODE_ID,
  SESSION_MODES,
  SESSION_STATUSES,
  SESSION_TTL_SECONDS,
} from "./constants.js";
import {
  clearPendingInputSessionId,
  getPendingInputSessionId,
  getSessionRecord,
  saveSessionRecord,
  setPendingInputSessionId,
} from "./kv-storage.js";
import { buildNodePath } from "./tag-tree.js";

function generateSessionId() {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

function withTimestamps(record, existingCreatedAt) {
  const now = new Date().toISOString();
  return {
    ...record,
    created_at: existingCreatedAt || now,
    updated_at: now,
  };
}

export async function createSession(env, fileRecord, tree, actorUserId = null) {
  const session = withTimestamps({
    session_id: generateSessionId(),
    chat_id: fileRecord.chat_id,
    source_message_id: fileRecord.message_id,
    control_message_id: null,
    file_unique_id: fileRecord.file_unique_id,
    file_id: fileRecord.file_id,
    file_name: fileRecord.file_name,
    current_node_id: DEFAULT_ROOT_NODE_ID,
    current_path: buildNodePath(tree, DEFAULT_ROOT_NODE_ID),
    selected_node_ids: [],
    selected_paths: [],
    navigation_stack: [DEFAULT_ROOT_NODE_ID],
    mode: SESSION_MODES.SELECTING,
    pending_parent_node_id: null,
    actor_user_id: actorUserId,
    status: SESSION_STATUSES.ACTIVE,
  });

  await saveSessionRecord(env, session, SESSION_TTL_SECONDS);
  return session;
}

export async function getSession(env, sessionId) {
  return getSessionRecord(env, sessionId);
}

export async function saveSession(env, session) {
  const prepared = withTimestamps(session, session.created_at);
  await saveSessionRecord(env, prepared, SESSION_TTL_SECONDS);
  return prepared;
}

export async function claimSessionActor(env, session, userId) {
  if (session.actor_user_id && session.actor_user_id !== userId) {
    return session;
  }

  return saveSession(env, {
    ...session,
    actor_user_id: userId,
  });
}

export async function setSessionControlMessage(env, session, controlMessageId) {
  return saveSession(env, {
    ...session,
    control_message_id: controlMessageId,
  });
}

export async function updateSessionSelection(env, session, selectedNodeIds, selectedPaths) {
  return saveSession(env, {
    ...session,
    selected_node_ids: selectedNodeIds,
    selected_paths: selectedPaths,
    mode: SESSION_MODES.SELECTING,
    pending_parent_node_id: null,
  });
}

export async function updateSessionNavigation(env, session, currentNodeId, navigationStack, currentPath) {
  return saveSession(env, {
    ...session,
    current_node_id: currentNodeId,
    navigation_stack: navigationStack,
    current_path: currentPath,
  });
}

export async function setAwaitingNewNodeInput(env, session, parentNodeId, actorUserId) {
  const updated = await saveSession(env, {
    ...session,
    actor_user_id: actorUserId,
    mode: SESSION_MODES.AWAITING_NEW_NODE_INPUT,
    pending_parent_node_id: parentNodeId,
    status: SESSION_STATUSES.ACTIVE,
  });

  await setPendingInputSessionId(env, actorUserId, updated.session_id, SESSION_TTL_SECONDS);
  return updated;
}

export async function clearAwaitingNewNodeInput(env, session) {
  if (session.actor_user_id) {
    await clearPendingInputSessionId(env, session.actor_user_id);
  }

  return saveSession(env, {
    ...session,
    mode: SESSION_MODES.SELECTING,
    pending_parent_node_id: null,
  });
}

export async function markSessionConfirmed(env, session) {
  if (session.actor_user_id) {
    await clearPendingInputSessionId(env, session.actor_user_id);
  }

  return saveSession(env, {
    ...session,
    mode: SESSION_MODES.CONFIRMED,
    status: SESSION_STATUSES.CONFIRMED,
    pending_parent_node_id: null,
  });
}

export async function markSessionExpired(env, session) {
  if (session.actor_user_id) {
    await clearPendingInputSessionId(env, session.actor_user_id);
  }

  return saveSession(env, {
    ...session,
    mode: SESSION_MODES.EXPIRED,
    status: SESSION_STATUSES.EXPIRED,
  });
}

export async function getPendingSessionForUser(env, userId) {
  const sessionId = await getPendingInputSessionId(env, userId);
  if (!sessionId) {
    return null;
  }

  return getSession(env, sessionId);
}
