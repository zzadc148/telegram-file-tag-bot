import { describe, expect, it } from "vitest";

import { createDefaultTagTree } from "../src/default-tags-tree.js";
import { addChildNode, buildNodePath, getChildren, resolveSelectedTags } from "../src/tag-tree.js";

describe("tag tree traversal", () => {
  it("builds the full node path", () => {
    const tree = createDefaultTagTree();
    expect(buildNodePath(tree, "n4")).toBe("root/文件/pdf");
  });

  it("returns sorted children for a parent", () => {
    const tree = createDefaultTagTree();
    const children = getChildren(tree, "root");
    expect(children.map((node) => node.name)).toEqual(["文件", "特殊", "项目"]);
  });

  it("resolves selected tag payloads with search tags", () => {
    const tree = createDefaultTagTree();
    expect(resolveSelectedTags(tree, ["n1", "n4"])).toEqual([
      {
        node_id: "n1",
        name: "项目",
        path: "root/项目",
        search_tag: "项目",
      },
      {
        node_id: "n4",
        name: "pdf",
        path: "root/文件/pdf",
        search_tag: "pdf",
      },
    ]);
  });
});

describe("add child node logic", () => {
  it("adds a selectable child node under a directory", () => {
    const tree = createDefaultTagTree();
    const { tree: nextTree, node } = addChildNode(tree, "n2", "压缩包");

    expect(node.selectable).toBe(true);
    expect(buildNodePath(nextTree, node.id)).toBe("root/文件/压缩包");
  });

  it("rejects duplicate names under the same parent", () => {
    const tree = createDefaultTagTree();
    expect(() => addChildNode(tree, "n2", "pdf")).toThrow(/Duplicate node name/);
  });
});
