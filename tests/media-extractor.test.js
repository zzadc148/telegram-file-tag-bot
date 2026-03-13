import { describe, expect, it } from "vitest";

import { extractMediaMetadata } from "../src/media-extractor.js";

describe("file metadata extraction for document", () => {
  it("extracts normalized metadata from a Telegram document message", () => {
    const metadata = extractMediaMetadata({
      message_id: 520,
      chat: {
        id: -1001234567890,
      },
      document: {
        file_id: "BQACAgUAAxkBAAE",
        file_unique_id: "AbCdEf123",
        file_name: "设计稿终版.zip",
        mime_type: "application/zip",
        file_size: 1024,
      },
    });

    expect(metadata).toEqual({
      id: "AbCdEf123",
      file_id: "BQACAgUAAxkBAAE",
      file_unique_id: "AbCdEf123",
      file_name: "设计稿终版.zip",
      media_type: "document",
      mime_type: "application/zip",
      file_size: 1024,
      chat_id: -1001234567890,
      message_id: 520,
    });
  });
});
