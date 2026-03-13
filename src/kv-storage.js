import { KEY_PREFIXES, SESSION_TTL_SECONDS } from "./constants.js";

function requireKv(env) {
  if (!env?.FILE_TAG_KV) {
    throw new Error("Missing FILE_TAG_KV binding");
  }

  return env.FILE_TAG_KV;
}

async function getJson(kv, key) {
  return kv.get(key, "json");
}

async function putJson(kv, key, value, options = {}) {
  await kv.put(key, JSON.stringify(value), options);
}

export function buildFileKey(fileUniqueId) {
  return `${KEY_PREFIXES.FILE}${fileUniqueId}`;
}

export function buildSessionKey(sessionId) {
  return `${KEY_PREFIXES.SESSION}${sessionId}`;
}

export function buildTagIndexKey(searchTag) {
  return `${KEY_PREFIXES.TAG_INDEX}${searchTag}`;
}

export function buildPendingInputKey(userId) {
  return `${KEY_PREFIXES.PENDING_INPUT}${userId}`;
}

export async function getTagTree(env) {
  return getJson(requireKv(env), KEY_PREFIXES.TAG_TREE);
}

export async function saveTagTree(env, tree) {
  await putJson(requireKv(env), KEY_PREFIXES.TAG_TREE, tree);
  return tree;
}

export async function getFileRecord(env, fileUniqueId) {
  return getJson(requireKv(env), buildFileKey(fileUniqueId));
}

export async function saveFileRecord(env, fileRecord) {
  await putJson(requireKv(env), buildFileKey(fileRecord.file_unique_id), fileRecord);
  return fileRecord;
}

export async function listFileRecords(env, limit = 100) {
  const kv = requireKv(env);
  const requestedLimit = Math.max(1, Math.min(limit, 1000));
  const listing = await kv.list({ prefix: KEY_PREFIXES.FILE, limit: requestedLimit });
  const files = await Promise.all(
    listing.keys.map((entry) => getJson(kv, entry.name)),
  );

  return files.filter(Boolean);
}

export async function getSessionRecord(env, sessionId) {
  return getJson(requireKv(env), buildSessionKey(sessionId));
}

export async function saveSessionRecord(env, session, ttlSeconds = SESSION_TTL_SECONDS) {
  await putJson(requireKv(env), buildSessionKey(session.session_id), session, {
    expirationTtl: ttlSeconds,
  });
  return session;
}

export async function deleteSessionRecord(env, sessionId) {
  await requireKv(env).delete(buildSessionKey(sessionId));
}

export async function getPendingInputSessionId(env, userId) {
  return requireKv(env).get(buildPendingInputKey(userId));
}

export async function setPendingInputSessionId(
  env,
  userId,
  sessionId,
  ttlSeconds = SESSION_TTL_SECONDS,
) {
  await requireKv(env).put(buildPendingInputKey(userId), sessionId, {
    expirationTtl: ttlSeconds,
  });
}

export async function clearPendingInputSessionId(env, userId) {
  await requireKv(env).delete(buildPendingInputKey(userId));
}

export async function addFileToTagIndex(env, searchTag, fileUniqueId) {
  const kv = requireKv(env);
  const key = buildTagIndexKey(searchTag);
  const existing = (await getJson(kv, key)) || {
    tag: searchTag,
    files: [],
  };

  if (!existing.files.includes(fileUniqueId)) {
    existing.files.push(fileUniqueId);
    await putJson(kv, key, existing);
  }

  return existing;
}
