"use client";

import { Badge, Empty, Loading, Stat, timeAgo, useFetch } from "../components/dashboard/ui";
import { PageTitle } from "../components/dashboard/DashShell";

const LABELS = {
  "auth.login": "signed in", "auth.login_failed": "failed sign-in", "auth.signup": "signed up", "auth.logout": "signed out",
  "auth.password_changed": "changed password", "auth.sessions_revoked": "signed out other devices",
};
const label = (a) => LABELS[a] || a.replace(/^\w+\./, "").replace(/_/g, " ");

function Bars({ rows, keyName }) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ul className="bar-list">
      {rows.map((r) => (
        <li key={r[keyName]}><span style={{ textTransform: "capitalize" }}>{r[keyName].replace(/-/g, " ")}</span>
          <div className="bar-track"><i style={{ width: `${(r.total / max) * 100}%` }} /></div><strong>{r.total}</strong></li>
      ))}
    </ul>
  );
}

export default function AdminOverview() {
  const { data, error, loading } = useFetch("/api/admin/overview");
  if (loading || error) return <><PageTitle title="Overview" /><Loading error={error} /></>;
  const c = data.counts;

  return (
    <>
      <PageTitle title="Overview">Everything happening in BALI - ARCADE at a glance.</PageTitle>
      <div className="stat-grid">
        <Stat label="Pending shop claims" value={c.pending_claims} href="/admin/claims" alert={c.pending_claims > 0} note={c.pending_claims ? "Needs your review" : "All caught up"} />
        <Stat label="Registered users" value={c.users} href="/admin/users" note={`${c.new_users_7d} new this week`} />
        <Stat label="Shops claimed" value={`${c.claimed_shops}/${c.shops}`} href="/admin/stores" note="Shops with an owner" />
        <Stat label="Reviews" value={c.reviews} href="/admin/reviews" note={c.reviews ? `${c.avg_rating} average rating` : "No reviews yet"} />
        <Stat label="Live promotions" value={c.live_promotions} />
        <Stat label="Active sessions" value={c.active_sessions} note={`${c.logins_24h} sign-in${c.logins_24h === 1 ? "" : "s"} in 24 h`} />
        <Stat label="Failed sign-ins (24 h)" value={c.failed_logins_24h} href="/admin/audit" alert={c.failed_logins_24h >= 10} note="See audit log" />
        <Stat label="Suspended accounts" value={c.suspended_users} />
      </div>

      <div className="grid-2">
        <section className="card"><div className="card-head"><h2>Users by role</h2></div><Bars rows={data.usersByRole} keyName="role" /></section>
        <section className="card"><div className="card-head"><h2>Shops by status</h2></div>
          {data.shopsByStatus.length ? <Bars rows={data.shopsByStatus} keyName="status" /> : <Empty title="No shops" />}</section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="card-head"><h2>Recent activity</h2><a className="btn btn-ghost btn-sm" href="/admin/audit">View all</a></div>
        {data.recentActivity.length ? (
          <ul className="activity">
            {data.recentActivity.map((e) => (
              <li key={e.id}><span><strong>{e.actor || "System"}</strong> {label(e.action)} {e.action.startsWith("admin.") && <Badge tone="info">admin</Badge>}</span><small>{timeAgo(e.createdAt)}</small></li>
            ))}
          </ul>
        ) : <Empty title="No activity yet" />}
      </section>
    </>
  );
}
