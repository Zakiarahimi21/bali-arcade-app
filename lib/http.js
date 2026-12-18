import { ZodError } from "zod";
import { getSession, verifyCsrf } from "./auth/session";

// An error that should be shown to the caller with a specific status code.
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const NO_STORE = { "Cache-Control": "no-store" };

export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { ...NO_STORE, ...headers } });
}

export const trustProxy = () => process.env.TRUST_PROXY === "true";

// The caller's IP. Forwarded headers are only believed when TRUST_PROXY=true,
// because otherwise any client could spoof them to dodge rate limits.
export function clientIp(request) {
  if (!trustProxy()) return null;
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  return ip ? ip.slice(0, 64) : null;
}

export function userAgent(request) {
  return (request.headers.get("user-agent") || "").slice(0, 300) || null;
}

// Reject cross-site writes. Browsers always send Origin / Sec-Fetch-Site on
// cross-origin requests; non-browser clients have no ambient cookies to abuse.
function assertSameOrigin(request) {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && !["same-origin", "none"].includes(fetchSite)) {
    throw new HttpError(403, "Cross-site request blocked.");
  }
  const origin = request.headers.get("origin");
  if (!origin) return;

  const allowed = new Set();
  const host =
    (trustProxy() && request.headers.get("x-forwarded-host")) ||
    request.headers.get("host");
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);

  if (!allowed.has(origin)) throw new HttpError(403, "Cross-site request blocked.");
}

export async function readJson(request, maxBytes = 64 * 1024) {
  const type = request.headers.get("content-type") || "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new HttpError(415, "Content-Type must be application/json.");
  }
  const text = await request.text();
  if (text.length > maxBytes) throw new HttpError(413, "Request body is too large.");
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new HttpError(400, "Invalid JSON body.");
  }
}

// Validate with a zod schema; failures become a 400 with per-field messages.
export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const fields = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_";
    fields[key] ??= issue.message;
  }
  throw new HttpError(400, Object.values(fields)[0] || "Invalid input.", { fields });
}

export function intParam(value, label = "id") {
  if (!/^\d{1,9}$/.test(String(value))) throw new HttpError(400, `Invalid ${label}.`);
  return Number(value);
}

export function pagination(request, defaultSize = 20) {
  const params = new URL(request.url).searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1);
  const size = Math.min(100, Math.max(1, Number.parseInt(params.get("size") || String(defaultSize), 10) || defaultSize));
  return { page, size, offset: (page - 1) * size, params };
}

/**
 * Wrap a Route Handler with the shared security checks.
 *   roles: restrict to these roles (omit = any signed-in user)
 *   auth:  false for public endpoints (login, signup, public store info)
 *   optionalAuth: resolve the session if present but do not require it
 */
export function route(options, handler) {
  const { roles = null, auth = true, optionalAuth = false, csrf = true } = options;

  return async (request, context) => {
    try {
      const mutating = MUTATING.has(request.method);
      if (mutating) assertSameOrigin(request);

      let session = null;
      if (auth || optionalAuth) {
        session = await getSession();
        if (auth && !session) throw new HttpError(401, "Please sign in to continue.");
      }
      if (session) {
        if (roles && !roles.includes(session.user.role)) {
          throw new HttpError(403, "You do not have permission to do that.");
        }
        if (mutating && csrf && !verifyCsrf(session, request.headers.get("x-csrf-token"))) {
          throw new HttpError(403, "Security token missing or expired. Refresh the page and try again.");
        }
      }

      const params = context?.params ? await context.params : {};
      return await handler({ request, params, session, user: session?.user ?? null });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export function errorResponse(error) {
  if (error instanceof HttpError) {
    return json({ error: error.message, ...error.extra }, error.status);
  }
  if (error instanceof ZodError) {
    return json({ error: "Invalid input." }, 400);
  }
  // Unique-violation from PostgreSQL.
  if (error?.code === "23505") {
    return json({ error: "That value is already in use." }, 409);
  }
  console.error("Request failed:", error);
  return json({ error: "Something went wrong. Please try again." }, 500);
}
