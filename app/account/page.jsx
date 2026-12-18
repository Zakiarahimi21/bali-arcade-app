import AccountPanel from "../components/dashboard/AccountPanel";
import { requirePageSession } from "../../lib/auth/guards";

export default async function AccountPage() {
  const { user } = await requirePageSession();
  return <AccountPanel user={user} />;
}
