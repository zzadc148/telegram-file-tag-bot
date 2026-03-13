import { formatHashtagLine } from "./hashtag-utils.js";
import { sendMessage } from "./telegram-api.js";

export function buildIndexMessage(fileRecord) {
  const hashtags = formatHashtagLine(fileRecord.tags || []);
  const tagLines = (fileRecord.tags || []).map((tag) => `- ${tag.path}`);

  return [
    "🏷 已归档",
    hashtags || "#untagged",
    "",
    `文件名：${fileRecord.file_name || "未命名文件"}`,
    "标签路径：",
    tagLines.length ? tagLines.join("\n") : "- （无）",
  ].join("\n");
}

export async function sendIndexMessage(env, fileRecord) {
  const text = buildIndexMessage(fileRecord);
  return sendMessage(env, {
    chat_id: fileRecord.chat_id,
    text,
    reply_parameters: {
      message_id: fileRecord.message_id,
    },
  });
}
