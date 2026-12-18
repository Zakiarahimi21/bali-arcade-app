import MapExperience from "./components/MapExperience";
import { csrfTokenFor, getSession } from "../lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Home() {
  // The map stays public; signing in only unlocks extras (editing, reviews).
  let auth = null;
  try {
    const session = await getSession();
    if (session) auth = { user: session.user, csrfToken: csrfTokenFor(session) };
  } catch (error) {
    console.error("Could not read the session:", error);
  }
  return <MapExperience auth={auth} />;
}
