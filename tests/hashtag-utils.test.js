import { describe, expect, it } from "vitest";

import { formatHashtagLine, normalizeSearchTag } from "../src/hashtag-utils.js";

describe("hashtag normalization", () => {
  it("normalizes mixed language labels predictably", () => {
    expect(normalizeSearchTag("项目A")).toBe("项目A");
    expect(normalizeSearchTag("产品 设计")).toBe("产品设计");
    expect(normalizeSearchTag("UI/UX")).toBe("uiux");
    expect(normalizeSearchTag("待 审")).toBe("待审");
  });

  it("formats hashtags for index message output", () => {
    expect(
      formatHashtagLine([
        { search_tag: "项目A" },
        { search_tag: "设计稿" },
        { search_tag: "项目A" },
      ]),
    ).toBe("#项目A #设计稿");
  });
});
