"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../../lib/client/api";
import { Stars, StarInput } from "./dashboard/ui";

// Loads the public profile (details, promotions, reviews) of a selected shop.
export function useShopInfo(feature) {
  const storeId = feature?.properties?.type === "shop" ? feature.properties.store_id : null;
  const [shop, setShop] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setShop(null);
    if (!storeId) return undefined;
    let live = true;
    api(`/api/stores/${encodeURIComponent(storeId)}/public`)
      .then((d) => live && setShop(d.shop))
      .catch(() => live && setShop(null));
    return () => { live = false; };
  }, [storeId, tick]);

  const reload = useCallback(() => setTick((n) => n + 1), []);
  return { storeId, shop, reload };
}

function ReviewForm({ storeId, mine, onDone }) {
  const [rating, setRating] = useState(mine?.rating || 0);
  const [comment, setComment] = useState(mine?.comment || "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    if (!rating) return setError("Choose a rating.");
    setBusy(true); setError("");
    try { await api(`/api/stores/${encodeURIComponent(storeId)}/reviews`, { method: "PUT", body: { rating, comment } }); onDone(); }
    catch (err) { setError(err.message); }
    setBusy(false);
  }
  async function remove() {
    setBusy(true);
    try { await api(`/api/stores/${encodeURIComponent(storeId)}/reviews`, { method: "DELETE" }); onDone(); } catch (err) { setError(err.message); }
    setBusy(false);
  }

  return (
    <form className="review-form" onSubmit={save}>
      <StarInput value={rating} onChange={setRating} />
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} placeholder="Share your experience (optional)" aria-label="Your review" />
      {error && <p className="field-error" role="alert">{error}</p>}
      <div style={{ display: "flex", gap: 8 }}>
        <button className="edit-button" type="submit" disabled={busy}>{mine ? "Update review" : "Post review"}</button>
        {mine && <button className="edit-button" type="button" disabled={busy} onClick={remove}>Delete</button>}
      </div>
    </form>
  );
}

export default function ShopInfo({ storeId, shop, auth, onChange }) {
  const [favBusy, setFavBusy] = useState(false);
  if (!shop) return null;

  async function toggleFavorite() {
    setFavBusy(true);
    try {
      await api(`/api/stores/${encodeURIComponent(storeId)}/favorite`, { method: shop.isFavorite ? "DELETE" : "PUT" });
      onChange();
    } catch {}
    setFavBusy(false);
  }

  return (
    <div className="shop-info">
      <div className="row">
        {shop.rating.total ? <span><Stars value={shop.rating.average} /> <small>{shop.rating.average} ({shop.rating.total})</small></span> : <small>No reviews yet</small>}
        {shop.canInteract && (
          <button className="fav-button" type="button" aria-pressed={shop.isFavorite} disabled={favBusy} onClick={toggleFavorite}>
            {shop.isFavorite ? "♥ Saved" : "♡ Save"}
          </button>
        )}
      </div>
      {shop.status === "temporarily-closed" && <p style={{ marginTop: 8 }}><strong>Temporarily closed</strong></p>}
      {shop.description && <p style={{ marginTop: 10 }}>{shop.description}</p>}
      {shop.hours && <p><strong>Hours:</strong> {shop.hours}</p>}
      {shop.phone && <p><strong>Phone:</strong> {shop.phone}</p>}
      {shop.email && <p><strong>Email:</strong> {shop.email}</p>}
      {shop.website && <p><a href={shop.website} target="_blank" rel="noopener noreferrer nofollow">Visit website ↗</a></p>}
      {shop.products.length > 0 && <p><strong>Products:</strong> {shop.products.join(", ")}</p>}
      {shop.brands.length > 0 && <p><strong>Brands:</strong> {shop.brands.join(", ")}</p>}

      {shop.promotions.length > 0 && (
        <>
          <h3>Offers</h3>
          {shop.promotions.map((p) => (
            <div className="promo-chip" key={p.id}>
              <strong>{p.title}{p.discountLabel ? ` — ${p.discountLabel}` : ""}</strong>
              {p.description && <p style={{ margin: "2px 0" }}>{p.description}</p>}
              {p.endsOn && <small>Until {p.endsOn}</small>}
            </div>
          ))}
        </>
      )}

      <h3>Reviews</h3>
      {shop.reviews.length ? shop.reviews.slice(0, 4).map((r) => (
        <div className="mini-review" key={r.id}>
          <Stars value={r.rating} /> <small>{r.author}</small>
          {r.comment && <p>{r.comment}</p>}
          {r.ownerReply && <div className="reply"><small>Reply from the shop</small>{r.ownerReply}</div>}
        </div>
      )) : <p className="empty-state">Be the first to review this shop.</p>}

      {shop.canInteract ? <ReviewForm key={shop.myReview?.rating ?? "new"} storeId={storeId} mine={shop.myReview} onDone={onChange} />
        : !auth && <p style={{ marginTop: 10 }}><Link href="/login">Sign in</Link> to save this shop or leave a review.</p>}
    </div>
  );
}
