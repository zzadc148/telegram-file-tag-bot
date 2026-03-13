import { DEFAULT_ROOT_NODE_ID } from "./constants.js";
import { createDefaultTagTree } from "./default-tags-tree.js";
import { getTagTree, saveTagTree } from "./kv-storage.js";
import { normalizeSearchTag } from "./hashtag-utils.js";

export function validateTagTree(tree) {
  if (!tree?.root_id || !tree?.nodes) {
    throw new Error("Invalid tag tree: missing root_id or nodes");
  }

  const rootNode = tree.nodes[tree.root_id];
  if (!rootNode) {
    throw new Error("Invalid tag tree: root node missing");
  }

  for (const node of Object.values(tree.nodes)) {
    if (!node.id || typeof node.name !== "string") {
      throw new Error("Invalid tag tree: malformed node");
    }

    if (node.parent_id && !tree.nodes[node.parent_id]) {
      throw new Error(`Invalid tag tree: missing parent for ${node.id}`);
    }
  }

  return true;
}

export async function ensureTagTree(env) {
  const existing = await getTagTree(env);
  if (existing) {
    validateTagTree(existing);
    return existing;
  }

  const tree = createDefaultTagTree(new Date().toISOString());
  await saveTagTree(env, tree);
  return tree;
}

export function getNode(tree, nodeId) {
  validateTagTree(tree);
  const node = tree.nodes[nodeId];
  if (!node) {
    throw new Error(`Unknown node: ${nodeId}`);
  }

  return node;
}

export function getChildren(tree, parentId) {
  validateTagTree(tree);
  return Object.values(tree.nodes)
    .filter((node) => node.parent_id === parentId)
    .sort((left, right) => {
      if (left.selectable !== right.selectable) {
        return left.selectable ? 1 : -1;
      }

      return left.name.localeCompare(right.name, "zh-Hans-CN");
    });
}

export function buildNodePath(tree, nodeId) {
  const segments = [];
  let cursor = getNode(tree, nodeId);

  while (cursor) {
    segments.unshift(cursor.name);
    cursor = cursor.parent_id ? tree.nodes[cursor.parent_id] : null;
  }

  return segments.join("/");
}

export function sanitizeNodeName(rawName) {
  const name = String(rawName || "").normalize("NFKC").trim();

  if (!name) {
    throw new Error("Node name cannot be empty");
  }

  if (name.includes("/")) {
    throw new Error("Node name cannot contain /");
  }

  return name;
}

function hasSiblingWithSameName(tree, parentId, name) {
  return getChildren(tree, parentId).some(
    (node) => node.name.localeCompare(name, "zh-Hans-CN", { sensitivity: "base" }) === 0,
  );
}

function getNextNodeId(tree) {
  const maxId = Object.keys(tree.nodes).reduce((max, id) => {
    const match = /^n(\d+)$/.exec(id);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  return `n${maxId + 1}`;
}

export function addChildNode(tree, parentId, rawName, selectable = true) {
  validateTagTree(tree);
  const parentNode = getNode(tree, parentId);
  const name = sanitizeNodeName(rawName);

  if (parentNode.selectable && parentNode.id !== DEFAULT_ROOT_NODE_ID) {
    throw new Error("Cannot add children under a selectable leaf node");
  }

  if (hasSiblingWithSameName(tree, parentId, name)) {
    throw new Error("Duplicate node name under the same parent");
  }

  const now = new Date().toISOString();
  const newNode = {
    id: getNextNodeId(tree),
    name,
    parent_id: parentId,
    selectable,
    created_at: now,
  };

  return {
    tree: {
      ...tree,
      nodes: {
        ...tree.nodes,
        [newNode.id]: newNode,
      },
    },
    node: newNode,
  };
}

export function resolveSelectedTags(tree, selectedNodeIds = []) {
  return selectedNodeIds.map((nodeId) => {
    const node = getNode(tree, nodeId);
    if (!node.selectable) {
      throw new Error(`Node ${nodeId} is not selectable`);
    }

    const path = buildNodePath(tree, nodeId);
    return {
      node_id: node.id,
      name: node.name,
      path,
      search_tag: normalizeSearchTag(node.name),
    };
  });
}
