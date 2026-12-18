"use client";

import { useState } from "react";
import { Badge, Empty, Loading, Pager, fmtDate, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

const tone = (a) => (a.includes("failed") || a.includes("deleted") || a.includes("suspended") ? "bad" : a.startsWith("admin.") ? "info" : a === "auth.login" ? "good" : "");

export default function AuditPage() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(1);
  const size = 30;
  const { data, error, loading } = useFetch(`/api/admin/audit?page=${page}&size=${size}&q=${encodeURIComponent(query)}&group=${group}`);

  return (
    <>
      <PageTitle title="Audit log">A record of sign-ins and administrative changes. Entries cannot be edited here.</PageTitle>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); setPage(1); }}>
        <input className="input search" type="search" placeholder="Search by email, action or target…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search audit log" />
        <select className="input" value={group} onChange={(e) => { setGroup(e.target.value); setPage(1); }} aria-label="Category">
          <option value="">All events</option><option value="auth">Authentication</option><option value="admin">Admin actions</option><option value="shop">Shop changes</option><option value="review">Reviews</option>
        </select>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      {loading && !data ? <Loading error={error} /> : error ? <Loading error={error} /> : !data.entries.length ? <div className="card"><Empty title="No events" /></div> : (
        <>
          <div className="table-wrap">
            <table className="data">
              <thead><tr><th>When</th><th>Who</th><th>Event</th><th>Target</th><th>IP</th></tr></thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.id}>
                    <td style={{ whiteSpace: "nowrap" }}>{fmtDate(e.createdAt, true)}</td>
                    <td>{e.actor || "—"}</td>
                    <td><Badge tone={tone(e.action)}>{e.action}</Badge></td>
                    <td className="mono">{e.targetType ? `${e.targetType} #${e.targetId}` : "—"}</td>
                    <td className="mono">{e.ip || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} size={size} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
