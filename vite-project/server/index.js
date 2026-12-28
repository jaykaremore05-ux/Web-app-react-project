import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const port = Number(process.env.AUTH_PORT || 4174);
const email = process.env.AUTH_EMAIL?.trim().toLowerCase();
const password = process.env.AUTH_PASSWORD;
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const maxBodyBytes = 8 * 1024;
const maxAttempts = 8;
const attemptWindowMs = 15 * 60 * 1000;
const sessions = new Map();
const failedAttempts = new Map();
const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(serverDirectory, "..");
const distDirectory = path.join(projectDirectory, "dist");

if (!email || !password) {
  throw new Error(
    "Set AUTH_EMAIL and AUTH_PASSWORD in .env.local before starting the auth server."
  );
}

function sendJson(response, statusCode, payload, headers = {}) {
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    ...headers,
  });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    request.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > maxBodyBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });

    request.on("end", () => {
      if (tooLarge) {
        const error = new Error("Request body is too large.");
        error.statusCode = 413;
        reject(error);
        return;
      }

      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        const error = new Error("Request body must be valid JSON.");
        error.statusCode = 400;
        reject(error);
      }
    });

    request.on("error", reject);
  });
}

function digest(value) {
  return createHash("sha256").update(value, "utf8").digest();
}

function matchesCredentials(submittedEmail, submittedPassword) {
  if (typeof submittedEmail !== "string" || typeof submittedPassword !== "string") {
    return false;
  }

  const emailMatches = timingSafeEqual(
    digest(submittedEmail.trim().toLowerCase()),
    digest(email)
  );
  const passwordMatches = timingSafeEqual(digest(submittedPassword), digest(password));
  return emailMatches && passwordMatches;
}

function getClientKey(request) {
  return request.socket.remoteAddress || "unknown";
}

function isRateLimited(clientKey) {
  const attempts = failedAttempts.get(clientKey) || [];
  const recentAttempts = attempts.filter(
    (timestamp) => Date.now() - timestamp < attemptWindowMs
  );
  failedAttempts.set(clientKey, recentAttempts);
  return recentAttempts.length >= maxAttempts;
}

function recordFailedAttempt(clientKey) {
  const attempts = failedAttempts.get(clientKey) || [];
  attempts.push(Date.now());
  failedAttempts.set(clientKey, attempts);
}

function getCookie(request, name) {
  const cookieHeader = request.headers.cookie || "";
  const match = cookieHeader.match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]*)`)
  );
  return match ? match[1] : "";
}

function getSession(request) {
  const sessionId = getCookie(request, "map_session");
  const session = sessions.get(sessionId);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return { sessionId, ...session };
}

function sessionCookie(value, maxAge) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `map_session=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function validateGisRequest(body) {
  if (
    typeof body?.question !== "string" ||
    !body.question.trim() ||
    body.question.length > 500 ||
    !Array.isArray(body.schema) ||
    body.schema.length > 30
  ) {
    throw Object.assign(new Error("Provide a question and a valid feature schema."), {
      statusCode: 400,
    });
  }

  const schema = body.schema.map((field) => {
    if (
      typeof field?.name !== "string" ||
      field.name.length > 80 ||
      !Array.isArray(field.values) ||
      field.values.length > 40 ||
      field.values.some((value) => typeof value !== "string" || value.length > 120)
    ) {
      throw Object.assign(new Error("The feature schema is invalid."), {
        statusCode: 400,
      });
    }
    return { name: field.name, values: field.values };
  });

  return { question: body.question.trim(), schema };
}

async function interpretGisQuestion(question, schema) {
  const apiKey = process.env.LLM_API_KEY?.trim();
  if (!apiKey) return { configured: false };

  const endpoint =
    process.env.LLM_API_URL?.trim() ||
    "https://api.openai.com/v1/chat/completions";
  const model = process.env.LLM_MODEL?.trim() || "gpt-4o-mini";
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: 120,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            'Convert the GIS question into JSON only: {"action":"count|filter|report|unknown","field":"field name or null","value":"exact observed value or null"}. Choose field and value only from the provided schema. Use count for numeric questions, filter for requests to show/find/highlight features, report for report/export requests. Never invent field names or values. Do not answer the question.',
        },
        {
          role: "user",
          content: JSON.stringify({ question, schema }),
        },
      ],
    }),
  });

  const payload = await response.json();
  if (!response.ok) {
    throw new Error(
      payload?.error?.message || "The configured LLM provider returned an error.",
    );
  }

  let intent;
  try {
    intent = JSON.parse(payload?.choices?.[0]?.message?.content ?? "");
  } catch {
    throw new Error("The LLM provider returned an invalid interpretation.");
  }

  if (!["count", "filter", "report", "unknown"].includes(intent?.action)) {
    return { configured: true, intent: { action: "unknown" } };
  }
  if (intent.field != null) {
    const field = schema.find((candidate) => candidate.name === intent.field);
    if (!field || !field.values.includes(String(intent.value))) {
      return { configured: true, intent: { action: "unknown" } };
    }
    return {
      configured: true,
      intent: { action: intent.action, field: field.name, value: String(intent.value) },
    };
  }
  return { configured: true, intent: { action: intent.action } };
}

async function handleApiRequest(request, response, pathname) {
  if (pathname === "/api/gis/interpret") {
    if (request.method !== "POST") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    try {
      const { question, schema } = validateGisRequest(await readJsonBody(request));
      sendJson(response, 200, await interpretGisQuestion(question, schema));
    } catch (error) {
      sendJson(response, error.statusCode || 502, {
        error: error.statusCode
          ? error.message
          : "Could not interpret the GIS question. Check the LLM provider settings and try again.",
      });
    }
    return;
  }

  if (pathname === "/api/login" && request.method === "POST") {
    const clientKey = getClientKey(request);
    if (isRateLimited(clientKey)) {
      sendJson(response, 429, { error: "Too many attempts. Try again later." });
      return;
    }

    try {
      const body = await readJsonBody(request);
      if (!matchesCredentials(body?.email, body?.password)) {
        recordFailedAttempt(clientKey);
        sendJson(response, 401, { error: "Email or password is incorrect." });
        return;
      }

      failedAttempts.delete(clientKey);
      const sessionId = randomBytes(32).toString("hex");
      const sessionDurationMs =
        body.rememberMe === true ? 30 * 24 * 60 * 60 * 1000 : sessionLifetimeMs;
      const employee = {
        id: "surveyor",
        name: "Surveyor",
        employee_code: "SURV-001",
      };
      sessions.set(sessionId, {
        employee,
        expiresAt: Date.now() + sessionDurationMs,
      });

      sendJson(
        response,
        200,
        { employee },
        { "Set-Cookie": sessionCookie(sessionId, sessionDurationMs / 1000) }
      );
    } catch (error) {
      sendJson(response, error.statusCode || 400, {
        error: error.statusCode ? error.message : "Could not read sign-in request.",
      });
    }
    return;
  }

  if (pathname === "/api/session" && request.method === "GET") {
    const session = getSession(request);
    if (!session) {
      sendJson(response, 200, { employee: null });
      return;
    }
    sendJson(response, 200, { employee: session.employee });
    return;
  }

  if (pathname === "/api/logout" && request.method === "POST") {
    const session = getSession(request);
    if (session) sessions.delete(session.sessionId);
    sendJson(
      response,
      200,
      { ok: true },
      { "Set-Cookie": sessionCookie("", 0) }
    );
    return;
  }

  sendJson(response, 404, { error: "Not found." });
}

function serveStaticFile(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "Method not allowed." });
    return;
  }

  if (!existsSync(distDirectory)) {
    sendJson(response, 503, { error: "Build the frontend before starting the app." });
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendJson(response, 400, { error: "Invalid URL path." });
    return;
  }

  const root = path.resolve(distDirectory);
  let filePath = decodedPath === "/"
    ? path.join(root, "index.html")
    : path.resolve(root, `.${decodedPath}`);
  if (!filePath.toLowerCase().startsWith(`${root}${path.sep}`.toLowerCase())) {
    sendJson(response, 403, { error: "Forbidden." });
    return;
  }

  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    filePath = path.join(root, "index.html");
  }

  const contentTypes = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".js": "text/javascript; charset=utf-8",
    ".jpeg": "image/jpeg",
    ".jpg": "image/jpeg",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
  };
  response.writeHead(200, {
    "Cache-Control": path.basename(filePath) === "index.html"
      ? "no-cache"
      : "public, max-age=31536000, immutable",
    "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });

  if (request.method === "HEAD") {
    response.end();
  } else {
    createReadStream(filePath).pipe(response);
  }
}

const server = createServer((request, response) => {
  let url;
  try {
    url = new URL(request.url || "/", "http://localhost");
  } catch {
    sendJson(response, 400, { error: "Invalid request URL." });
    return;
  }
  if (url.pathname.startsWith("/api/")) {
    void handleApiRequest(request, response, url.pathname);
    return;
  }
  serveStaticFile(request, response, url.pathname);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Surveyor auth server listening on http://127.0.0.1:${port}`);
});

function closeServer() {
  server.close(() => process.exit(0));
}

process.on("SIGINT", closeServer);
process.on("SIGTERM", closeServer);
