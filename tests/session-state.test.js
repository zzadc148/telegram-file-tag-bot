import { describe, expect, it } from "vitest";

import { createDefaultTagTree } from "../src/default-tags-tree.js";
import {
  createSession,
  getPendingSessionForUser,
  getSession,
  markSessionConfirmed,
  setAwaitingNewNodeInput,
} from "../src/session-state.js";
import { createMockEnv } from "./helpers/mock-kv.js";

describe("session helper logic", () => {
  it("creates and loads session state from KV", async () => {
    const env = createMockEnv();
    const tree = createDefaultTagTree();
    const session = await createSession(
      env,
      {
        file_unique_id: "file-1",
        file_id: "telegram-file-id",
        file_name: "设计稿.zip",
        chat_id: -1001001001001,
        message_id: 101,
      },
      tree,
      12345,
    );

    const stored = await getSession(env, session.session_id);
    expect(stored.file_unique_id).toBe("file-1");
    expect(stored.current_path).toBe("root");
  });

  it("tracks pending node input mapping by operator id", async () => {
    const env = createMockEnv();
    const tree = createDefaultTagTree();
    const session = await createSession(
      env,
      {
        file_unique_id: "file-2",
        file_id: "telegram-file-id-2",
        file_name: "需求.docx",
        chat_id: -1001001001001,
        message_id: 102,
      },
      tree,
      null,
    );

    const awaiting = await setAwaitingNewNodeInput(env, session, "n4", 999);
    const pending = await getPendingSessionForUser(env, 999);

    expect(awaiting.pending_parent_node_id).toBe("n4");
    expect(pending.session_id).toBe(session.session_id);

    const confirmed = await markSessionConfirmed(env, awaiting);
    expect(confirmed.status).toBe("confirmed");
  });
});
