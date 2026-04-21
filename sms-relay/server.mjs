import http from "node:http";

const port = 8787;
const messages = [];
const fast2SmsApiKey = process.env.FAST2SMS_API_KEY ?? "";
const fast2SmsRoute = process.env.FAST2SMS_ROUTE ?? "otp";
const fast2SmsLanguage = process.env.FAST2SMS_LANGUAGE ?? "english";

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function normalizePhoneNumber(phone) {
  if (!phone) {
    return null;
  }
  const digits = String(phone).replace(/\D/g, "");
  if (digits.length === 10) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  return digits || null;
}

async function sendViaFast2Sms(entry) {
  if (!fast2SmsApiKey) {
    return { skipped: true, reason: "FAST2SMS_API_KEY is not configured" };
  }

  const numbers = normalizePhoneNumber(entry.phone);
  if (!numbers) {
    throw new Error(`Unable to derive a valid phone number from "${entry.phone}"`);
  }

  const body = new URLSearchParams();
  if (fast2SmsRoute === "otp" && entry.code && /^\d{1,8}$/.test(String(entry.code))) {
    body.set("route", "otp");
    body.set("variables_values", String(entry.code));
    body.set("numbers", numbers);
  } else {
    body.set("route", "q");
    body.set("language", fast2SmsLanguage);
    body.set("message", entry.text || `Your verification code is ${entry.code ?? ""}`.trim());
    body.set("numbers", numbers);
  }

  const response = await fetch("https://www.fast2sms.com/dev/bulkV2", {
    method: "POST",
    headers: {
      authorization: fast2SmsApiKey,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  const text = await response.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }

  if (!response.ok || parsed?.return === false) {
    const message = parsed?.message ? JSON.stringify(parsed.message) : text;
    throw new Error(`Fast2SMS request failed (${response.status}): ${message}`);
  }

  return {
    skipped: false,
    route: body.get("route"),
    numbers,
    response: parsed,
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function parseMessage(rawBody) {
  try {
    const payload = JSON.parse(rawBody);
    const eventType = payload?.contextInfo?.eventType ?? "unknown";
    const phone = payload?.contextInfo?.recipientPhoneNumber ?? payload?.args?.lastPhone ?? "unknown";
    const code = payload?.args?.code ?? null;
    const text = payload?.templateData?.text ?? "";
    const entry = {
      receivedAt: new Date().toISOString(),
      eventType,
      phone,
      code,
      text,
      delivery: null,
      payload,
    };
    messages.unshift(entry);
    if (messages.length > 20) {
      messages.length = 20;
    }
    return entry;
  } catch {
    return null;
  }
}

function htmlPage() {
  const latest = messages[0];
  const latestCode = latest?.code ?? "No code received yet";
  const cards = messages
    .map((message) => {
      const prettyPayload = JSON.stringify(message.payload, null, 2)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      const delivery = message.delivery
        ? `<div class="row"><span>Delivery</span><code>${escapeHtml(JSON.stringify(message.delivery))}</code></div>`
        : "";
      return `
        <article class="card">
          <div class="meta">
            <strong>${message.eventType}</strong>
            <span>${message.receivedAt}</span>
          </div>
          <div class="row"><span>Phone</span><code>${message.phone}</code></div>
          <div class="row"><span>Code</span><code>${message.code ?? "n/a"}</code></div>
          ${delivery}
          <details>
            <summary>Payload</summary>
            <pre>${prettyPayload}</pre>
          </details>
        </article>
      `;
    })
    .join("");

  return `<!doctype html>
  <html lang="en">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>Local SMS Relay</title>
      <style>
        :root {
          color-scheme: light;
          --bg: #f6f7fb;
          --surface: #ffffff;
          --text: #152033;
          --muted: #5f6b7a;
          --accent: #0f766e;
          --border: #d9e0ea;
        }
        * { box-sizing: border-box; }
        body {
          margin: 0;
          font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          background: linear-gradient(180deg, #eef6ff 0%, var(--bg) 30%);
          color: var(--text);
        }
        main {
          max-width: 960px;
          margin: 0 auto;
          padding: 32px 20px 48px;
        }
        .hero, .card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          box-shadow: 0 10px 30px rgba(17, 24, 39, 0.06);
        }
        .hero {
          padding: 24px;
          margin-bottom: 20px;
        }
        h1 {
          margin: 0 0 8px;
          font-size: 28px;
        }
        p {
          margin: 0;
          color: var(--muted);
        }
        .latest {
          margin-top: 20px;
          display: inline-block;
          padding: 14px 18px;
          border-radius: 14px;
          background: #ecfdf5;
          border: 1px solid #a7f3d0;
        }
        .latest code {
          font-size: 28px;
          color: var(--accent);
          font-weight: 700;
        }
        .grid {
          display: grid;
          gap: 16px;
        }
        .card {
          padding: 18px;
        }
        .meta, .row {
          display: flex;
          justify-content: space-between;
          gap: 16px;
          align-items: center;
        }
        .meta {
          margin-bottom: 12px;
        }
        .row {
          margin: 8px 0;
        }
        code, pre {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        }
        pre {
          overflow: auto;
          padding: 12px;
          background: #0f172a;
          color: #e2e8f0;
          border-radius: 12px;
        }
        summary {
          cursor: pointer;
          color: var(--accent);
          margin-top: 10px;
        }
      </style>
    </head>
    <body>
      <main>
        <section class="hero">
          <h1>Local SMS Relay</h1>
          <p>This dev-only page shows SMS payloads received from ZITADEL's HTTP SMS provider.</p>
          <div class="latest">
            Latest verification code:
            <code>${latestCode}</code>
          </div>
          <p style="margin-top: 14px;">
            Fast2SMS forwarding:
            <strong>${fast2SmsApiKey ? "enabled" : "disabled"}</strong>
          </p>
        </section>
        <section class="grid">
          ${cards || '<article class="card"><p>No SMS messages received yet.</p></article>'}
        </section>
      </main>
    </body>
  </html>`;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(htmlPage());
    return;
  }

  if (req.method === "GET" && req.url === "/messages") {
    res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(messages, null, 2));
    return;
  }

  if (req.method === "POST" && req.url === "/sms") {
    try {
      const rawBody = await readBody(req);
      const entry = parseMessage(rawBody);
      if (!entry) {
        res.writeHead(400, { "content-type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ ok: false, error: "Invalid JSON payload" }));
        return;
      }
      entry.delivery = await sendViaFast2Sms(entry);
      console.log(
        `[sms-relay] ${entry.eventType} -> ${entry.phone} code=${entry.code ?? "n/a"} fast2sms=${entry.delivery.skipped ? "skipped" : "sent"}`
      );
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, delivery: entry.delivery }));
    } catch (error) {
      res.writeHead(500, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: error instanceof Error ? error.message : "Unknown error" }));
    }
    return;
  }

  res.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ ok: false, error: "Not found" }));
});

server.listen(port, "0.0.0.0", () => {
  console.log(`[sms-relay] listening on http://0.0.0.0:${port}`);
});
