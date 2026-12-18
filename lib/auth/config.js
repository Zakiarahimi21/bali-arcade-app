// Auth settings that are safe to import from middleware (Edge runtime) too.

// Cookies are "Secure" in production. Set COOKIE_SECURE=false only when you
// run `npm start` over plain http on a trusted network.
export function secureCookies() {
  if (process.env.COOKIE_SECURE) return process.env.COOKIE_SECURE === "true";
  return process.env.NODE_ENV === "production";
}

// The __Host- prefix makes browsers refuse a cookie that was not set by this
// exact host over https with Path=/ (blocks cookie-tossing from subdomains).
export function cookieName() {
  return secureCookies() ? "__Host-bali_session" : "bali_session";
}

// Seconds. Admins get short sessions; everyone else stays signed in longer.
export const SESSION_POLICY = {
  admin: { idle: 30 * 60, absolute: 8 * 60 * 60 },
  default: { idle: 24 * 60 * 60, absolute: 14 * 24 * 60 * 60 },
};

export function sessionPolicy(role) {
  return role === "admin" ? SESSION_POLICY.admin : SESSION_POLICY.default;
}

export const ROLES = ["admin", "shopkeeper", "visitor"];
export const SIGNUP_ROLES = ["visitor", "shopkeeper"];

export function homeForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "shopkeeper") return "/dashboard";
  return "/";
}

// Only follow same-site, role-appropriate relative redirects after sign-in.
export function safeNext(value, role) {
  const fallback = homeForRole(role);
  if (typeof value !== "string" || value.length > 200) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(value)) return fallback;
  if (value.startsWith("/api") || value.startsWith("/login")) return fallback;
  if (value.startsWith("/admin") && role !== "admin") return fallback;
  if (value.startsWith("/dashboard") && role !== "shopkeeper") return fallback;
  return value;
}
