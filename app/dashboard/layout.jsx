import DashShell from "../components/dashboard/DashShell";
import { requirePageSession } from "../../lib/auth/guards";

export const metadata = { title: "Shop dashboard | BALI - ARCADE", robots: { index: false } };

export default async function ShopLayout({ children }) {
  const { user, csrfToken } = await requirePageSession(["shopkeeper"]);
  return <DashShell user={user} csrfToken={csrfToken}>{children}</DashShell>;
}
