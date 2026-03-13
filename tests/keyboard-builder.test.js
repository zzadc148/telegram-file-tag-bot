import { describe, expect, it } from "vitest";

import { buildInlineKeyboard, buildMenuText } from "../src/keyboard-builder.js";
import { createDefaultTagTree } from "../src/default-tags-tree.js";

describe("keyboard building", () => {
  it("builds an inline keyboard with directories, toggles and actions", () => {
    const tree = createDefaultTagTree();
    const session = {
      session_id: "abcd1234",
      current_node_id: "root",
      current_path: "root",
      selected_node_ids: ["n1"],
      selected_paths: ["root/项目"],
      navigation_stack: ["root"],
      mode: "selecting",
    };

    const keyboard = buildInlineKeyboard(session, tree);
    expect(keyboard.inline_keyboard[0][0].text).toContain("📁");
    expect(keyboard.inline_keyboard.at(-1)[0].text).toContain("Confirm");
  });

  it("renders selected paths in menu text", () => {
    const text = buildMenuText(
      {
        current_path: "root/文件",
        selected_paths: ["root/项目", "root/文件/pdf"],
        mode: "selecting",
      },
      {
        file_name: "合同.pdf",
        media_type: "document",
      },
    );

    expect(text).toContain("文件名：合同.pdf");
    expect(text).toContain("root/项目");
    expect(text).toContain("当前路径：root/文件");
  });
});
