import { route, json } from "../../../../../lib/http";
import { pool } from "../../../../../lib/db";

// Public profile of a shop, looked up by its map id (e.g. "S-30"): details,
// live promotions and reviews. If the caller is signed in, their own review
// and favourite flag are included.
export const GET = route({ auth: false, optionalAuth: true }, async ({ params, user }) => {
  const found = await pool.query(
    `SELECT s.id, s.store_id, s.name, s.category, s.status, s.owner_id,
            d.description, d.hours, d.contact_phone, d.contact_email, d.website,
            COALESCE(d.products, '{}') AS products, COALESCE(d.brands, '{}') AS brands, d.image
     FROM mall.stores s
     LEFT JOIN mall.store_details d ON d.store_id = s.id
     WHERE s.store_id = $1 AND s.type = 'shop'`,
    [params.id],
  );
  const store = found.rows[0];
  if (!store) return json({ shop: null });

  const [promos, reviews, stats, mine, favorite] = await Promise.all([
    pool.query(
      `SELECT id, title, description, discount_label, to_char(ends_on, 'YYYY-MM-DD') AS ends_on
       FROM mall.promotions
       WHERE store_id = $1 AND is_active AND starts_on <= current_date
         AND (ends_on IS NULL OR ends_on >= current_date)
       ORDER BY created_at DESC LIMIT 5`,
      [store.id],
    ),
    pool.query(
      `SELECT r.id, r.rating, r.comment, r.owner_reply, r.created_at, u.full_name
       FROM mall.reviews r JOIN mall.users u ON u.id = r.user_id
       WHERE r.store_id = $1 ORDER BY r.created_at DESC LIMIT 10`,
      [store.id],
    ),
    pool.query(
      "SELECT COALESCE(round(avg(rating), 1), 0) AS average, count(*)::int AS total FROM mall.reviews WHERE store_id = $1",
      [store.id],
    ),
    user
      ? pool.query("SELECT rating, comment FROM mall.reviews WHERE store_id = $1 AND user_id = $2", [store.id, user.id])
      : { rows: [] },
    user
      ? pool.query("SELECT 1 FROM mall.favorites WHERE store_id = $1 AND user_id = $2", [store.id, user.id])
      : { rows: [] },
  ]);

  return json({
    shop: {
      storeId: store.store_id,
      name: store.name,
      category: store.category,
      status: store.status,
      description: store.description || "",
      hours: store.hours || "",
      phone: store.contact_phone || "",
      email: store.contact_email || "",
      website: store.website || "",
      products: store.products,
      brands: store.brands,
      image: store.image || null,
      rating: { average: Number(stats.rows[0].average), total: stats.rows[0].total },
      promotions: promos.rows.map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description || "",
        discountLabel: p.discount_label || "",
        endsOn: p.ends_on,
      })),
      reviews: reviews.rows.map((r) => ({
        id: r.id,
        rating: r.rating,
        comment: r.comment || "",
        ownerReply: r.owner_reply || "",
        createdAt: r.created_at,
        author: String(r.full_name || "Visitor").split(" ")[0],
      })),
      canInteract: Boolean(user) && user.id !== store.owner_id && user.role !== "admin",
      myReview: mine.rows[0] ? { rating: mine.rows[0].rating, comment: mine.rows[0].comment || "" } : null,
      isFavorite: favorite.rows.length > 0,
    },
  });
});
