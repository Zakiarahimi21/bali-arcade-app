import DashShell from "../components/dashboard/DashShell";
import { requirePageSession } from "../../lib/auth/guards";

export const metadata = { title: "Admin | BALI - ARCADE", robots: { index: false } };

// Every page under /admin is rendered only for signed-in administrators.
export default async function AdminLayout({ children }) {
  const { user, csrfToken } = await requirePageSession(["admin"]);
  return <DashShell user={user} csrfToken={csrfToken}>{children}</DashShell>;
}
