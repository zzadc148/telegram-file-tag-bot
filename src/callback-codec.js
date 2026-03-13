import { CALLBACK_ACTIONS, CALLBACK_MAX_BYTES } from "./constants.js";

const VALID_ACTIONS = new Set(Object.values(CALLBACK_ACTIONS));

export function encodeCallbackData(action, sessionId, nodeId = null) {
  if (!VALID_ACTIONS.has(action)) {
    throw new Error(`Unsupported callback action: ${action}`);
  }

  const parts = [action, sessionId];
  if (nodeId) {
    parts.push(nodeId);
  }

  const encoded = parts.join(":");
  const byteLength = new TextEncoder().encode(encoded).length;
  if (byteLength > CALLBACK_MAX_BYTES) {
    throw new Error(`callback_data too long: ${byteLength} bytes`);
  }

  return encoded;
}

export function parseCallbackData(data) {
  if (typeof data !== "string" || !data) {
    throw new Error("Missing callback_data");
  }

  const byteLength = new TextEncoder().encode(data).length;
  if (byteLength > CALLBACK_MAX_BYTES) {
    throw new Error("callback_data exceeds Telegram limit");
  }

  const parts = data.split(":");
  const [action, sessionId, nodeId] = parts;

  if (!VALID_ACTIONS.has(action) || !sessionId || parts.length > 3) {
    throw new Error("Invalid callback_data format");
  }

  return {
    action,
    sessionId,
    nodeId: nodeId || null,
  };
}
