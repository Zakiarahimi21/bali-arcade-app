import { route, json } from "../../../../lib/http";
import { pool } from "../../../../lib/db";

export const GET = route({ roles: ["shopkeeper"] }, async ({ user }) => {
  const [stores, claims] = await Promise.all([
    pool.query(
      `SELECT s.id, s.store_id, s.name, s.category, s.status, f.floor_name,
              (SELECT round(avg(rating), 1) FROM mall.reviews r WHERE r.store_id = s.id) AS rating,
              (SELECT count(*)::int FROM mall.reviews r WHERE r.store_id = s.id) AS review_count,
              (SELECT count(*)::int FROM mall.reviews r WHERE r.store_id = s.id AND r.owner_reply IS NULL) AS unanswered,
              (SELECT count(*)::int FROM mall.favorites v WHERE v.store_id = s.id) AS favorites,
              (SELECT count(*)::int FROM mall.promotions p WHERE p.store_id = s.id AND p.is_active
                 AND p.starts_on <= current_date AND (p.ends_on IS NULL OR p.ends_on >= current_date)) AS live_promotions,
              (d.store_id IS NOT NULL AND d.description IS NOT NULL AND d.hours IS NOT NULL
                 AND d.contact_phone IS NOT NULL) AS profile_complete
       FROM mall.stores s
       LEFT JOIN mall.floors f ON f.id = s.floor_id
       LEFT JOIN mall.store_details d ON d.store_id = s.id
       WHERE s.owner_id = $1 ORDER BY s.name`,
      [user.id],
    ),
    pool.query(
      `SELECT c.id, c.status, c.review_note, c.created_at, s.name AS store_name, s.store_id
       FROM mall.store_claims c JOIN mall.stores s ON s.id = c.store_id
       WHERE c.user_id = $1 ORDER BY c.created_at DESC LIMIT 20`,
      [user.id],
    ),
  ]);

  return json({
    stores: stores.rows.map((s) => ({
      id: s.id,
      storeId: s.store_id,
      name: s.name,
      category: s.category,
      status: s.status,
      floor: s.floor_name,
      rating: s.rating === null ? null : Number(s.rating),
      reviewCount: s.review_count,
      unanswered: s.unanswered,
      favorites: s.favorites,
      livePromotions: s.live_promotions,
      profileComplete: s.profile_complete,
    })),
    claims: claims.rows.map((c) => ({
      id: c.id,
      status: c.status,
      reviewNote: c.review_note,
      createdAt: c.created_at,
      storeName: c.store_name,
      storeId: c.store_id,
    })),
  });
});
