const DEFAULT_TIMESTAMP = "2026-03-13T00:00:00.000Z";

export function createDefaultTagTree(now = DEFAULT_TIMESTAMP) {
  return {
    root_id: "root",
    nodes: {
      root: {
        id: "root",
        name: "root",
        parent_id: null,
        selectable: false,
        created_at: now,
      },
      n1: {
        id: "n1",
        name: "项目",
        parent_id: "root",
        selectable: true,
        created_at: now,
      },
      n2: {
        id: "n2",
        name: "文件",
        parent_id: "root",
        selectable: false,
        created_at: now,
      },
      n3: {
        id: "n3",
        name: "文档",
        parent_id: "n2",
        selectable: true,
        created_at: now,
      },
      n4: {
        id: "n4",
        name: "pdf",
        parent_id: "n2",
        selectable: true,
        created_at: now,
      },
      n5: {
        id: "n5",
        name: "图片",
        parent_id: "n2",
        selectable: true,
        created_at: now,
      },
      n6: {
        id: "n6",
        name: "音频",
        parent_id: "n2",
        selectable: true,
        created_at: now,
      },
      n7: {
        id: "n7",
        name: "视频",
        parent_id: "n2",
        selectable: true,
        created_at: now,
      },
      n8: {
        id: "n8",
        name: "特殊",
        parent_id: "root",
        selectable: true,
        created_at: now,
      },
    },
  };
}
