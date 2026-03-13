function containsCjk(value) {
  return /[\p{Script=Han}]/u.test(value);
}

export function normalizeSearchTag(name) {
  const normalized = String(name || "")
    .normalize("NFKC")
    .trim()
    .replace(/[\s/_-]+/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, "");

  if (!normalized) {
    return "untagged";
  }

  return containsCjk(normalized) ? normalized : normalized.toLowerCase();
}

export function dedupeSearchTags(tags) {
  const seen = new Set();
  const results = [];

  for (const tag of tags) {
    if (!seen.has(tag.search_tag)) {
      seen.add(tag.search_tag);
      results.push(tag);
    }
  }

  return results;
}

export function formatHashtagLine(tags) {
  return dedupeSearchTags(tags)
    .map((tag) => `#${tag.search_tag}`)
    .join(" ");
}
