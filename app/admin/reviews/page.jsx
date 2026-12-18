"use client";

import { useState } from "react";
import { api } from "../../../lib/client/api";
import { Empty, Loading, Pager, Stars, fmtDate, useAction, useConfirm, useFetch } from "../../components/dashboard/ui";
import { PageTitle } from "../../components/dashboard/DashShell";

export default function ReviewsPage() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [rating, setRating] = useState("");
  const [page, setPage] = useState(1);
  const size = 12;
  const { data, error, loading, reload } = useFetch(`/api/admin/reviews?page=${page}&size=${size}&q=${encodeURIComponent(query)}&rating=${rating}`);
  const run = useAction();
  const [confirm, confirmDialog] = useConfirm();

  async function remove(review) {
    if (!(await confirm({ title: "Delete review?", message: `Remove ${review.author.name}'s review of ${review.store.name}. This cannot be undone.`, confirmLabel: "Delete", danger: true }))) return;
    if (await run(() => api(`/api/admin/reviews/${review.id}`, { method: "DELETE" }), "Review deleted")) reload();
  }

  return (
    <>
      <PageTitle title="Reviews">Moderate visitor reviews.</PageTitle>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()); setPage(1); }}>
        <input className="input search" type="search" placeholder="Search review text, shop or author…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search reviews" />
        <select className="input" value={rating} onChange={(e) => { setRating(e.target.value); setPage(1); }} aria-label="Rating">
          <option value="">Any rating</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star{n > 1 ? "s" : ""}</option>)}
        </select>
        <button className="btn btn-primary" type="submit">Search</button>
      </form>

      {loading && !data ? <Loading error={error} /> : error ? <Loading error={error} /> : !data.reviews.length ? <div className="card"><Empty title="No reviews found" /></div> : (
        <section className="card">
          {data.reviews.map((r) => (
            <article className="review" key={r.id}>
              <div className="review-head">
                <Stars value={r.rating} /><strong>{r.store.name}</strong>
                <small>by {r.author.name} · {r.author.email} · {fmtDate(r.createdAt)}</small>
                <button className="btn btn-danger btn-sm" style={{ marginLeft: "auto" }} onClick={() => remove(r)}>Delete</button>
              </div>
              <p>{r.comment || <em style={{ color: "var(--soft)" }}>No written comment</em>}</p>
              {r.ownerReply && <div className="reply"><small>Owner reply</small>{r.ownerReply}</div>}
            </article>
          ))}
        </section>
      )}
      {data && <Pager page={page} size={size} total={data.total} onPage={setPage} />}
      {confirmDialog}
    </>
  );
}
