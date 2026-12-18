"use client";

// Small fetch wrapper for the browser. Sends the CSRF token that the server
// rendered into the page, and turns error responses into thrown Errors.
let csrfToken = "";

export function setCsrfToken(token) {
  csrfToken = token || "";
}

export class ApiError extends Error {
  constructor(message, status, fields) {
    super(message);
    this.status = status;
    this.fields = fields || {};
  }
}

export async function api(url, { method = "GET", body } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: "same-origin",
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection.", 0);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON error page.
  }

  if (response.status === 401 && !url.startsWith("/api/auth/")) {
    window.location.assign("/login");
    throw new ApiError("Your session has ended. Please sign in again.", 401);
  }
  if (!response.ok) {
    throw new ApiError(data?.error || `Request failed (${response.status})`, response.status, data?.fields);
  }
  return data;
}
