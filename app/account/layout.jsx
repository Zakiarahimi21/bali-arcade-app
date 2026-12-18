import DashShell from "../components/dashboard/DashShell";
import { requirePageSession } from "../../lib/auth/guards";

export const metadata = { title: "My account | BALI - ARCADE", robots: { index: false } };

export default async function AccountLayout({ children }) {
  const { user, csrfToken } = await requirePageSession();
  return <DashShell user={user} csrfToken={csrfToken}>{children}</DashShell>;
}
