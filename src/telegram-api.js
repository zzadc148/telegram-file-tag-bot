function getBotApiUrl(env, method) {
  if (!env?.BOT_TOKEN) {
    throw new Error("Missing BOT_TOKEN secret");
  }

  return `https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`;
}

export async function callTelegramApi(env, method, payload = {}) {
  const url = getBotApiUrl(env, method);
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await response.json().catch(() => ({
    ok: false,
    description: "Telegram API returned non-JSON response",
  }));

  if (!response.ok || !body.ok) {
    console.error("Telegram API error", {
      method,
      status: response.status,
      payload,
      body,
    });

    const description = body.description || `Telegram API ${method} failed`;
    throw new Error(description);
  }

  return body.result;
}

export function sendMessage(env, payload) {
  return callTelegramApi(env, "sendMessage", payload);
}

export function editMessageText(env, payload) {
  return callTelegramApi(env, "editMessageText", payload);
}

export function editMessageReplyMarkup(env, payload) {
  return callTelegramApi(env, "editMessageReplyMarkup", payload);
}

export function answerCallbackQuery(env, payload) {
  return callTelegramApi(env, "answerCallbackQuery", payload);
}

export function setWebhook(env, payload) {
  return callTelegramApi(env, "setWebhook", payload);
}

export function deleteMessage(env, payload) {
  return callTelegramApi(env, "deleteMessage", payload);
}
