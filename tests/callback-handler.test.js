import { describe, expect, it } from "vitest";

import { parseCallbackData } from "../src/callback-handler.js";
import { encodeCallbackData } from "../src/callback-codec.js";
import { CALLBACK_ACTIONS } from "../src/constants.js";

describe("callback parsing", () => {
  it("parses compact callback payload", () => {
    const encoded = encodeCallbackData(CALLBACK_ACTIONS.TOGGLE, "abcd1234", "n2");
    expect(parseCallbackData(encoded)).toEqual({
      action: "t",
      sessionId: "abcd1234",
      nodeId: "n2",
    });
  });

  it("rejects malformed callback payload", () => {
    expect(() => parseCallbackData("broken")).toThrow(/Invalid callback_data format/);
  });
});
