import { afterEach, describe, expect, it, vi } from "vitest";

import { getFileRecord, getTagTree } from "../src/kv-storage.js";
import { handleChannelPost } from "../src/webhook-handler.js";
import { createMockEnv, buildTelegramOkResult } from "./helpers/mock-kv.js";

describe("channel_post update handling", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores file metadata and sends a tag menu message", async () => {
    const env = createMockEnv();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () =>
        buildTelegramOkResult({
          message_id: 521,
        }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await handleChannelPost(env, {
      message_id: 520,
      chat: {
        id: -1001001001001,
      },
      document: {
        file_id: "file-id",
        file_unique_id: "unique-id",
        file_name: "设计稿终版.zip",
        mime_type: "application/zip",
      },
    });

    const storedFile = await getFileRecord(env, "unique-id");
    const storedTree = await getTagTree(env);

    expect(result.status).toBe("menu-sent");
    expect(storedFile.file_name).toBe("设计稿终版.zip");
    expect(storedFile.pending_session_id).toBeTruthy();
    expect(storedTree.root_id).toBe("root");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
