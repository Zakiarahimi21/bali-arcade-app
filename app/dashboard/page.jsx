"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "../../lib/client/api";
import { Badge, Button, Empty, Field, Loading, Stars, Stat, fmtDate, useAction, useFetch } from "../components/dashboard/ui";
import { PageTitle } from "../components/dashboard/DashShell";

function ClaimForm({ onDone }) {
  const available = useFetch("/api/auth/available-stores");
  const [storeId, setStoreId] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const run = useAction();

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const ok = await run(() => api("/api/shop/claims", { method: "POST", body: { storeId: Number(storeId), message } }), "Request sent to the administrator");
    setBusy(false);
    if (ok) { setStoreId(""); setMessage(""); onDone(); }
  }
  return (
    <form onSubmit={submit}>
      <div className="field-row">
        <Field label="Shop unit" htmlFor="claim-store">
          <select id="claim-store" value={storeId} onChange={(e) => setStoreId(e.target.value)} required>
            <option value="">Select a shop…</option>
            {available.data?.stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </Field>
        <Field label="Note (optional)" htmlFor="claim-msg"><input id="claim-msg" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={300} /></Field>
      </div>
      <Button type="submit" loading={busy} disabled={!storeId}>Request this shop</Button>
    </form>
  );
}

export default function ShopOverview() {
  const { data, error, loading, reload } = useFetch("/api/shop/overview");
  const run = useAction();
  if (loading && !data) return <><PageTitle title="Overview" /><Loading error={error} /></>;
  if (error) return <><PageTitle title="Overview" /><Loading error={error} /></>;

  const { stores, claims } = data;
  const pending = claims.filter((c) => c.status === "pending");
  const total = (key) => stores.reduce((sum, s) => sum + s[key], 0);
  const rated = stores.filter((s) => s.rating !== null);
  const avg = rated.length ? (rated.reduce((n, s) => n + s.rating * s.reviewCount, 0) / Math.max(1, rated.reduce((n, s) => n + s.reviewCount, 0))).toFixed(1) : "—";

  async function withdraw(id) {
    if (await run(() => api(`/api/shop/claims/${id}`, { method: "DELETE" }), "Request withdrawn")) reload();
  }

  return (
    <>
      <PageTitle title={stores.length ? "Overview" : "Welcome"}>
        {stores.length ? "How your shops are doing." : "Your account is ready. The administrator needs to confirm your shop."}
      </PageTitle>

      {!stores.length && (
        <div className="alert alert-info" role="status">
          {pending.length
            ? "Your shop claim is waiting for approval. You will get access to the shop tools as soon as it is approved."
            : "You do not manage a shop yet. Request one below."}
        </div>
      )}

      {stores.length > 0 && (
        <>
          <div className="stat-grid">
            <Stat label="Your shops" value={stores.length} href="/dashboard/shop" />
            <Stat label="Average rating" value={avg} note={`${total("reviewCount")} review${total("reviewCount") === 1 ? "" : "s"}`} href="/dashboard/reviews" />
            <Stat label="Awaiting your reply" value={total("unanswered")} alert={total("unanswered") > 0} href="/dashboard/reviews" />
            <Stat label="Saved by visitors" value={total("favorites")} note="Added to favourites" />
            <Stat label="Live promotions" value={total("livePromotions")} href="/dashboard/promotions" />
          </div>

          <div className="shop-grid" style={{ marginBottom: 20 }}>
            {stores.map((s) => (
              <article className="shop-card" key={s.id}>
                <header>
                  <div><h3>{s.name}</h3><p>{s.storeId} · {s.floor} · {s.category}</p></div>
                  <Badge>{s.status}</Badge>
                </header>
                <div className="shop-metrics">
                  <div><strong>{s.rating ?? "—"}</strong><small>Rating</small></div>
                  <div><strong>{s.reviewCount}</strong><small>Reviews</small></div>
                  <div><strong>{s.favorites}</strong><small>Saved</small></div>
                </div>
                {!s.profileComplete && <div className="alert alert-warn" style={{ marginBottom: 12 }}>Add a description, hours and phone so visitors can find you.</div>}
                <Link className="btn btn-ghost btn-sm" href="/dashboard/shop">Edit shop page</Link>
              </article>
            ))}
          </div>
        </>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="card-head"><h2>Request another shop</h2></div>
          <p className="card-sub" style={{ marginBottom: 14 }}>Pick an unclaimed unit. The administrator reviews every request.</p>
          <ClaimForm onDone={reload} />
        </section>
        <section className="card">
          <div className="card-head"><h2>Your requests</h2></div>
          {claims.length ? claims.map((c) => (
            <div className="promo-row" key={c.id}>
              <div><h3>{c.storeName} <span className="mono" style={{ color: "var(--soft)" }}>({c.storeId})</span></h3>
                <p>Requested {fmtDate(c.createdAt)}{c.reviewNote ? ` — “${c.reviewNote}”` : ""}</p><Badge>{c.status}</Badge></div>
              {c.status === "pending" && <div><button className="btn btn-ghost btn-sm" onClick={() => withdraw(c.id)}>Withdraw</button></div>}
            </div>
          )) : <Empty title="No requests yet" />}
        </section>
      </div>
    </>
  );
}
