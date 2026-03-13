import { describe, expect, it } from "vitest";

import { buildIndexMessage } from "../src/index-message.js";

describe("index message generation", () => {
  it("renders hashtags and tag paths", () => {
    const text = buildIndexMessage({
      file_name: "合同.pdf",
      tags: [
        {
          search_tag: "项目",
          path: "root/项目",
        },
        {
          search_tag: "pdf",
          path: "root/文件/pdf",
        },
      ],
    });

    expect(text).toContain("🏷 已归档");
    expect(text).toContain("#项目 #pdf");
    expect(text).toContain("- root/项目");
  });
});
