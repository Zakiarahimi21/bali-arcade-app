"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Badge, Empty, Loading, Pager, timeAgo, useAction, useConfirm, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

export default function UsersPage() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const size = 15;
  const url = `/api/admin/users?page=${page}&size=${size}&q=${encodeURIComponent(query)}&role=${role}&status=${status}`;
  const { data, error, loading, reload } = useFetch(url);
  const run = useAction();
  const [confirm, confirmDialog] = useConfirm();

  const filter = (setter) => (e) => { setter(e.target.value); setPage(1); };

  async function toggle(user) {
    const suspend = user.status === "active";
    if (suspend && !(await confirm({ title: "Suspend account?", message: `${user.email} will be signed out everywhere and will not be able to sign in.`, confirmLabel: "Suspend", danger: true }))) return;
    if (await run(() => api(`/api/admin/users/${user.id}`, { method: "PATCH", body: { status: suspend ? "suspended" : "active" } }), suspend ? "Account suspended" : "Account re-activated")) reload();
  }
  async function signOutEverywhere(user) {
    if (await run(() => api(`/api/admin/users/${user.id}/sessions`, { method: "DELETE" }), "User signed out on all devices")) reload();
  }
  async function remove(user) {
    if (!(await confirm({ title: "Delete account?", message: `This permanently deletes ${user.email}, their reviews and favourites. Shops they own become unassigned.`, confirmLabel: "Delete", danger: true }))) return;
    if (await run(() => api(`/api/admin/users/${user.id}`, { method: "DELETE" }), "Account deleted")) reload();
  }

  return (
    <>
      <PageTitle title="Users">Search, suspend or remove accounts.</PageTitle>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); setPage(1); }}>
        <input className="input search" type="search" placeholder="Search name, email or business…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search users" />
        <select className="input" value={role} onChange={filter(setRole)} aria-label="Filter by role">
          <option value="">All roles</option><option value="admin">Admins</option><option value="shopkeeper">Shopkeepers</option><option value="visitor">Visitors</option>
        </select>
        <select className="input" value={status} onChange={filter(setStatus)} aria-label="Filter by status">
          <option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option>
        </select>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      {loading && !data ? <Loading error={error} /> : error ? <Loading error={error} /> : !data.users.length ? <div className="card"><Empty title="No users found" /></div> : (
        <>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Shops</th><th>Last sign-in</th><th /></tr></thead>
              <tbody>
                {data.users.map((u) => (
                  <tr key={u.id}>
                    <td><span className="cell-main">{u.fullName || "—"}</span><span className="cell-sub">{u.email}{u.businessName ? ` · ${u.businessName}` : ""}</span></td>
                    <td><Badge>{u.role}</Badge></td>
                    <td><Badge>{u.status}</Badge></td>
                    <td>{u.shopCount}</td>
                    <td>{timeAgo(u.lastLoginAt)}</td>
                    <td>
                      {u.role === "admin" ? <span className="cell-sub" style={{ textAlign: "right" }}>Managed on the server</span> : (
                        <div className="row-actions">
                          <button className="btn btn-ghost btn-sm" onClick={() => toggle(u)}>{u.status === "active" ? "Suspend" : "Activate"}</button>
                          <button className="btn btn-ghost btn-sm" disabled={!u.activeSessions} onClick={() => signOutEverywhere(u)}>Sign out</button>
                          <button className="btn btn-danger btn-sm" onClick={() => remove(u)}>Delete</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} size={size} total={data.total} onPage={setPage} />
        </>
      )}
      {confirmDialog}
    </>
  );
}
