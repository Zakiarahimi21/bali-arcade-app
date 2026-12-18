"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api, setCsrfToken } from "../../../lib/client/api";
import { NAV } from "../../../lib/nav";
import UserMenu from "../UserMenu";
import { ToastProvider } from "./ui";

// Sidebar + top bar shared by the admin area, the shop dashboard and /account.
export default function DashShell({ user, csrfToken, children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null);
  setCsrfToken(csrfToken);

  const nav = NAV[user.role];
  useEffect(() => setOpen(false), [pathname]);

  // Badge with the number of shop claims waiting for review.
  useEffect(() => {
    if (user.role !== "admin") return;
    api("/api/admin/overview").then((d) => setPending(d.counts.pending_claims)).catch(() => {});
  }, [user.role, pathname]);

  const isActive = (href) => (href === "/admin" || href === "/dashboard" ? pathname === href : pathname.startsWith(href));

  return (
    <ToastProvider>
      <div className="dash">
        <aside className={`dash-side${open ? " is-open" : ""}`} aria-label="Dashboard navigation">
          <Link className="dash-brand" href="/"><span aria-hidden="true">●</span>BALI - ARCADE</Link>
          <div className="dash-area">{nav.area}</div>
          <nav className="dash-nav">
            {nav.links.map((link) => (
              <Link key={link.href} href={link.href} className={`dash-link${isActive(link.href) ? " is-active" : ""}`}
                aria-current={isActive(link.href) ? "page" : undefined}>
                <span className="nav-icon" aria-hidden="true">{link.icon}</span>{link.label}
                {link.badge === "pendingClaims" && pending > 0 && <span className="count">{pending}</span>}
              </Link>
            ))}
            <Link href="/" className="dash-link"><span className="nav-icon" aria-hidden="true">⌑</span>View mall map</Link>
          </nav>
        </aside>
        <div className="dash-main">
          <header className="dash-top">
            <button className="menu-toggle" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              <span /><span /><span />
            </button>
            <div style={{ flex: 1 }} />
            <UserMenu user={user} />
          </header>
          <div className="dash-content">{children}</div>
        </div>
      </div>
    </ToastProvider>
  );
}

export function PageTitle({ title, children }) {
  return (
    <div style={{ marginBottom: 22 }}>
      <h1 style={{ margin: 0, fontFamily: '"Playfair Display", Georgia, serif', fontSize: 28, fontWeight: 600 }}>{title}</h1>
      {children && <p style={{ margin: "6px 0 0", color: "var(--soft)", fontSize: 14 }}>{children}</p>}
    </div>
  );
}
