export class MockKVNamespace {
  constructor() {
    this.store = new Map();
  }

  async get(key, type) {
    if (!this.store.has(key)) {
      return null;
    }

    const value = this.store.get(key);
    if (type === "json") {
      return JSON.parse(value);
    }

    return value;
  }

  async put(key, value) {
    this.store.set(key, value);
  }

  async delete(key) {
    this.store.delete(key);
  }

  async list({ prefix = "", limit = 1000 } = {}) {
    const keys = [...this.store.keys()]
      .filter((key) => key.startsWith(prefix))
      .slice(0, limit)
      .map((name) => ({ name }));

    return {
      keys,
      list_complete: true,
      cursor: "",
    };
  }
}

export function createMockEnv(overrides = {}) {
  return {
    FILE_TAG_KV: new MockKVNamespace(),
    BOT_TOKEN: "test-token",
    WEBHOOK_SECRET: "secret",
    ADMIN_TOKEN: "admin-token",
    DEFAULT_CHANNEL_ID: "-1001001001001",
    ALLOWED_OPERATOR_IDS: "",
    ...overrides,
  };
}

export function buildTelegramOkResult(result = {}) {
  return {
    ok: true,
    result,
  };
}
