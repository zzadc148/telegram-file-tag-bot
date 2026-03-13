import { MAX_FILES_API_PAGE_SIZE, ROUTES, TELEGRAM_SECRET_HEADER } from "./constants.js";
import { listFileRecords } from "./kv-storage.js";
import { handleTelegramUpdate } from "./webhook-handler.js";

const FALLBACK_HTML = `<!doctype html>
<html lang="zh-CN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>telegram-file-tag-bot</title>
  </head>
  <body>
    <h1>telegram-file-tag-bot</h1>
    <p>Cloudflare Workers + Telegram 私有频道文件归档索引机器人。</p>
  </body>
</html>`;

function json(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
    },
  });
}

function isAuthorizedAdmin(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  return token && env.ADMIN_TOKEN && token === env.ADMIN_TOKEN;
}

async function serveRoot(request, env) {
  if (env.ASSETS?.fetch) {
    const assetResponse = await env.ASSETS.fetch(request);
    if (assetResponse.status !== 404) {
      return assetResponse;
    }
  }

  return new Response(FALLBACK_HTML, {
    headers: {
      "content-type": "text/html; charset=utf-8",
    },
  });
}

async function handleFilesApi(request, env) {
  if (!isAuthorizedAdmin(request, env)) {
    return json({ ok: false, error: "Unauthorized" }, 401);
  }

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") || "50");
  const files = await listFileRecords(env, Math.min(limit, MAX_FILES_API_PAGE_SIZE));
  return json({
    ok: true,
    count: files.length,
    files,
  });
}

async function handleWebhook(request, env) {
  if (env.WEBHOOK_SECRET) {
    const secret = request.headers.get(TELEGRAM_SECRET_HEADER);
    if (secret !== env.WEBHOOK_SECRET) {
      return json({ ok: false, error: "Invalid webhook secret" }, 401);
    }
  }

  let update;
  try {
    update = await request.json();
  } catch {
    return json({ ok: false, error: "Invalid JSON body" }, 400);
  }

  try {
    const result = await handleTelegramUpdate(env, update);
    return json({ ok: true, result });
  } catch (error) {
    console.error("Webhook processing failed", error);
    return json(
      {
        ok: false,
        error: error.message || "Internal Server Error",
      },
      500,
    );
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === ROUTES.ROOT) {
      return serveRoot(request, env);
    }

    if (request.method === "GET" && url.pathname === ROUTES.HEALTH) {
      return json({
        ok: true,
        status: "healthy",
        timestamp: new Date().toISOString(),
      });
    }

    if (request.method === "GET" && url.pathname === ROUTES.FILES_API) {
      return handleFilesApi(request, env);
    }

    if (request.method === "POST" && url.pathname === ROUTES.WEBHOOK) {
      return handleWebhook(request, env);
    }

    return json({ ok: false, error: "Not Found" }, 404);
  },
};
