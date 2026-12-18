import { redirect } from "next/navigation";
import AuthForm from "../components/auth/AuthForm";
import { getSession } from "../../lib/auth/session";
import { homeForRole, safeNext } from "../../lib/auth/config";

export const metadata = { title: "Sign in | BALI - ARCADE", robots: { index: false } };

export default async function LoginPage({ searchParams }) {
  const params = await searchParams;
  let session = null;
  try {
    session = await getSession();
  } catch (error) {
    console.error(error);
  }
  if (session) redirect(safeNext(params?.next, session.user.role) || homeForRole(session.user.role));

  const next = typeof params?.next === "string" ? params.next : "";
  return <AuthForm next={next} initialTab={params?.tab === "signup" ? "signup" : "signin"} />;
}
