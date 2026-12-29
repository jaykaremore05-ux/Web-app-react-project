// Netlify Function that replaces server/index.js in production.
// Routes: /api/login, /api/session, /api/logout, /api/gis/interpret
// Sessions are stateless (HMAC-signed cookie) because functions keep no memory.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { interpretGisQuestion, validateGisRequest } from "../../server/gis.js";

export const config = { path: "/api/*" };

const email = process.env.AUTH_EMAIL?.trim().toLowerCase();
const password = process.env.AUTH_PASSWORD;
const sessionSecret =
  process.env.SESSION_SECRET || `session:${password ?? ""}:${email ?? ""}`;
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const rememberLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const maxAttempts = 8;
const attemptWindowMs = 15 * 60 * 1000;
const failedAttempts = new Map(); // best effort: per warm function instance

const employee = { id: "surveyor", name: "Surveyor", employee_code: "SURV-001" };

const baseHeaders = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function json(status, payload, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...baseHeaders, ...extraHeaders },
  });
}

const digest = (value) => createHash("sha256").update(value, "utf8").digest();

function matchesCredentials(submittedEmail, submittedPassword) {
  if (typeof submittedEmail !== "string" || typeof submittedPassword !== "string") {
    return false;
  }
  const emailOk = timingSafeEqual(
    digest(submittedEmail.trim().toLowerCase()),
    digest(email),
  );
  const passwordOk = timingSafeEqual(digest(submittedPassword), digest(password));
  return emailOk && passwordOk;
}

function sign(value) {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
}

function createToken(durationMs) {
  const body = Buffer.from(
    JSON.stringify({ exp: Date.now() + durationMs }),
  ).toString("base64url");
  return `${body}.${sign(body)}`;
}

function isValidToken(token) {
  const [body, signature] = String(token || "").split(".");
  if (!body || !signature) return false;
  const expected = sign(body);
  if (
    signature.length !== expected.length ||
    !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    return false;
  }
  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")).exp > Date.now();
  } catch {
    return false;
  }
}

function getCookie(request, name) {
  const match = (request.headers.get("cookie") || "").match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]*)`),
  );
  return match ? decodeURIComponent(match[1]) : "";
}

const sessionCookie = (value, maxAgeSeconds) =>
  `map_session=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAgeSeconds}; Secure`;

function isRateLimited(key) {
  const recent = (failedAttempts.get(key) || []).filter(
    (time) => Date.now() - time < attemptWindowMs,
  );
  failedAttempts.set(key, recent);
  return recent.length >= maxAttempts;
}

async function readBody(request, maxBytes) {
  const text = await request.text();
  if (text.length > maxBytes) {
    throw Object.assign(new Error("Request body is too large."), { statusCode: 413 });
  }
  try {
    return JSON.parse(text);
  } catch {
    throw Object.assign(new Error("Request body must be valid JSON."), {
      statusCode: 400,
    });
  }
}

export default async function handler(request, context) {
  const { pathname } = new URL(request.url);

  if (pathname === "/api/gis/interpret") {
    if (request.method !== "POST") return json(405, { error: "Method not allowed." });
    try {
      const { question, schema } = validateGisRequest(await readBody(request, 8 * 1024));
      return json(200, await interpretGisQuestion(question, schema));
    } catch (error) {
      return json(error.statusCode || 502, {
        error: error.statusCode
          ? error.message
          : "Could not interpret the GIS question. Check the LLM provider settings and try again.",
      });
    }
  }

  if (pathname === "/api/login" && request.method === "POST") {
    if (!email || !password) {
      return json(500, { error: "AUTH_EMAIL and AUTH_PASSWORD are not configured." });
    }
    const clientKey = context?.ip || request.headers.get("x-nf-client-connection-ip") || "unknown";
    if (isRateLimited(clientKey)) {
      return json(429, { error: "Too many attempts. Try again later." });
    }
    try {
      const body = await readBody(request, 8 * 1024);
      if (!matchesCredentials(body?.email, body?.password)) {
        failedAttempts.set(clientKey, [...(failedAttempts.get(clientKey) || []), Date.now()]);
        return json(401, { error: "Email or password is incorrect." });
      }
      failedAttempts.delete(clientKey);
      const durationMs = body.rememberMe === true ? rememberLifetimeMs : sessionLifetimeMs;
      return json(
        200,
        { employee },
        { "Set-Cookie": sessionCookie(createToken(durationMs), durationMs / 1000) },
      );
    } catch (error) {
      return json(error.statusCode || 400, {
        error: error.statusCode ? error.message : "Could not read sign-in request.",
      });
    }
  }

  if (pathname === "/api/session" && request.method === "GET") {
    const valid = email && password && isValidToken(getCookie(request, "map_session"));
    return json(200, { employee: valid ? employee : null });
  }

  if (pathname === "/api/logout" && request.method === "POST") {
    return json(200, { ok: true }, { "Set-Cookie": sessionCookie("", 0) });
  }

  return json(404, { error: "Not found." });
}
