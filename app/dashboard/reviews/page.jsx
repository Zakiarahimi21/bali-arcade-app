"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Button, Empty, Loading, Pager, Stars, Stat, fmtDate, useAction, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

function Reply({ review, onDone }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(review.ownerReply || "");
  const [busy, setBusy] = useState(false);
  const run = useAction();

  async function save() {
    setBusy(true);
    const ok = await run(() => api(`/api/shop/reviews/${review.id}/reply`, { method: "PUT", body: { reply: text } }), "Reply published");
    setBusy(false);
    if (ok) { setOpen(false); onDone(); }
  }
  async function remove() {
    if (await run(() => api(`/api/shop/reviews/${review.id}/reply`, { method: "DELETE" }), "Reply removed")) onDone();
  }

  return (
    <>
      {review.ownerReply && !open && <div className="reply"><small>Your reply · {fmtDate(review.ownerRepliedAt)}</small>{review.ownerReply}</div>}
      {open ? (
        <div style={{ marginTop: 10 }}>
          <textarea className="input" value={text} maxLength={600} onChange={(e) => setText(e.target.value)} style={{ minHeight: 76 }} aria-label="Your reply" placeholder="Thank the customer or address their concern…" />
          <div className="row-actions" style={{ marginTop: 8 }}>
            <Button className="btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="btn-primary btn-sm" loading={busy} disabled={!text.trim()} onClick={save}>Post reply</Button>
          </div>
        </div>
      ) : (
        <div className="row-actions" style={{ justifyContent: "flex-start", marginTop: 10 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>{review.ownerReply ? "Edit reply" : "Reply"}</button>
          {review.ownerReply && <button className="btn btn-ghost btn-sm" onClick={remove}>Remove reply</button>}
        </div>
      )}
    </>
  );
}

export default function ShopReviewsPage() {
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const size = 10;
  const { data, error, loading, reload } = useFetch(`/api/shop/reviews?page=${page}&size=${size}&filter=${filter}`);

  if (loading && !data) return <><PageTitle title="Reviews" /><Loading error={error} /></>;
  if (error) return <><PageTitle title="Reviews" /><Loading error={error} /></>;

  return (
    <>
      <PageTitle title="Reviews">What visitors say about your shop. Replies are public.</PageTitle>
      <div className="stat-grid">
        <Stat label="Average rating" value={data.summary.total ? data.summary.average : "—"} note={data.summary.total ? undefined : "No reviews yet"} />
        <Stat label="Total reviews" value={data.summary.total} />
        <Stat label="Awaiting reply" value={data.summary.unanswered} alert={data.summary.unanswered > 0} />
      </div>
      <div className="tabs" role="tablist">
        {[["all", "All reviews"], ["unanswered", "Needs a reply"]].map(([v, l]) => <button key={v} role="tab" aria-selected={filter === v} onClick={() => { setFilter(v); setPage(1); }}>{l}</button>)}
      </div>
      {!data.reviews.length ? <div className="card"><Empty title={filter === "unanswered" ? "Nothing to reply to" : "No reviews yet"} /></div> : (
        <>
          <section className="card">
            {data.reviews.map((r) => (
              <article className="review" key={r.id}>
                <div className="review-head"><Stars value={r.rating} /><strong>{r.author}</strong><small>{r.storeName} · {fmtDate(r.createdAt)}</small></div>
                <p>{r.comment || <em style={{ color: "var(--soft)" }}>No written comment</em>}</p>
                <Reply review={r} onDone={reload} />
              </article>
            ))}
          </section>
          <Pager page={page} size={size} total={data.total} onPage={setPage} />
        </>
      )}
    </>
  );
}
