"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/client/api";

// "Sign in" button for visitors, account menu once signed in.
export default function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  if (!user) return <Link className="auth-link" href="/login">Sign in</Link>;

  const initials = user.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
  const home = user.role === "admin" ? ["/admin", "Admin dashboard"] : user.role === "shopkeeper" ? ["/dashboard", "Shop dashboard"] : null;

  async function signOut() {
    try { await api("/api/auth/logout", { method: "POST" }); } catch {}
    window.location.assign("/login");
  }

  return (
    <div className="user-menu" ref={ref}>
      <button className="user-button" type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="avatar" aria-hidden="true">{initials}</span><span>{user.fullName.split(" ")[0]}</span>
      </button>
      {open && (
        <div className="user-pop" role="menu">
          <header><strong>{user.fullName}</strong><small>{user.email}</small></header>
          {home && <Link role="menuitem" href={home[0]}>{home[1]}</Link>}
          <Link role="menuitem" href="/account">Profile &amp; security</Link>
          <button role="menuitem" type="button" onClick={signOut}>Sign out</button>
        </div>
      )}
    </div>
  );
}
