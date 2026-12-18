import { route, json } from "../../../../lib/http";
import { csrfTokenFor } from "../../../../lib/auth/session";

export const GET = route({}, async ({ session, user }) =>
  json({ user, csrfToken: csrfTokenFor(session) }),
);
