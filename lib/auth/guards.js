import { redirect } from "next/navigation";
import { getSession, csrfTokenFor } from "./session";
import { homeForRole } from "./config";

// Use in server components / layouts. Redirects instead of rendering when the
// visitor is signed out or has the wrong role.
export async function requirePageSession(roles) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (roles && !roles.includes(session.user.role)) redirect(homeForRole(session.user.role));
  return { session, user: session.user, csrfToken: csrfTokenFor(session) };
}
