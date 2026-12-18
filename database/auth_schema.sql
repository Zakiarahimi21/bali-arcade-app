-- BALI - ARCADE: authentication, roles, dashboards.
--
-- Safe to run more than once. Apply AFTER the base database exists
-- (database/bali_arcade.sql, or database/schema.sql + import_data.js):
--
--   npm run db:migrate
--   (or) psql -U postgres -d bali_arcade -f database/auth_schema.sql
--
-- Adds: roles on mall.users, server-side sessions, login-attempt tracking,
-- an audit log, shop claims, store ownership, promotions, favourites and
-- review replies.

BEGIN;

CREATE SCHEMA IF NOT EXISTS mall;

CREATE OR REPLACE FUNCTION mall.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Base tables that older setups (schema.sql) do not have yet.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mall.users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE mall.stores
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE IF NOT EXISTS mall.store_details (
    id SERIAL PRIMARY KEY,
    store_id INTEGER REFERENCES mall.stores(id) ON DELETE CASCADE,
    products TEXT[],
    brands TEXT[],
    hours VARCHAR(100),
    contact_phone VARCHAR(20),
    contact_email VARCHAR(100),
    website VARCHAR(200),
    rating NUMERIC(3,2) DEFAULT 0,
    reviews INTEGER DEFAULT 0,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS mall.reviews (
    id SERIAL PRIMARY KEY,
    store_id INTEGER REFERENCES mall.stores(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES mall.users(id) ON DELETE CASCADE,
    rating INTEGER,
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT reviews_rating_check CHECK (rating >= 1 AND rating <= 5)
);

-- Deleting a user or store must not be blocked by (or orphan) their content.
ALTER TABLE mall.reviews DROP CONSTRAINT IF EXISTS reviews_user_id_fkey;
ALTER TABLE mall.reviews ADD CONSTRAINT reviews_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES mall.users(id) ON DELETE CASCADE;
ALTER TABLE mall.reviews DROP CONSTRAINT IF EXISTS reviews_store_id_fkey;
ALTER TABLE mall.reviews ADD CONSTRAINT reviews_store_id_fkey
    FOREIGN KEY (store_id) REFERENCES mall.stores(id) ON DELETE CASCADE;
ALTER TABLE mall.store_details DROP CONSTRAINT IF EXISTS store_details_store_id_fkey;
ALTER TABLE mall.store_details ADD CONSTRAINT store_details_store_id_fkey
    FOREIGN KEY (store_id) REFERENCES mall.stores(id) ON DELETE CASCADE;

-- ---------------------------------------------------------------------------
-- Users: roles + profile fields.
-- ---------------------------------------------------------------------------
ALTER TABLE mall.users
    ADD COLUMN IF NOT EXISTS full_name VARCHAR(100),
    ADD COLUMN IF NOT EXISTS phone VARCHAR(30),
    ADD COLUMN IF NOT EXISTS business_name VARCHAR(120),
    ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'visitor',
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ DEFAULT now();

ALTER TABLE mall.users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE mall.users ADD CONSTRAINT users_role_check
    CHECK (role IN ('admin', 'shopkeeper', 'visitor'));
ALTER TABLE mall.users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE mall.users ADD CONSTRAINT users_status_check
    CHECK (status IN ('active', 'suspended'));

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_idx ON mall.users (lower(email));
CREATE INDEX IF NOT EXISTS idx_users_role ON mall.users (role);

DROP TRIGGER IF EXISTS update_users_updated_at ON mall.users;
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON mall.users
    FOR EACH ROW EXECUTE FUNCTION mall.update_updated_at_column();

-- ---------------------------------------------------------------------------
-- Sessions: only a SHA-256 hash of the cookie token is stored.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mall.sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INTEGER NOT NULL REFERENCES mall.users(id) ON DELETE CASCADE,
    token_hash CHAR(64) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    idle_timeout_seconds INTEGER NOT NULL,
    ip TEXT,
    user_agent TEXT,
    revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON mall.sessions (user_id) WHERE revoked_at IS NULL;

-- Login / signup attempts for rate limiting. identifier is a hash, not an email.
CREATE TABLE IF NOT EXISTS mall.auth_attempts (
    id BIGSERIAL PRIMARY KEY,
    kind VARCHAR(20) NOT NULL,
    identifier CHAR(64),
    ip TEXT,
    success BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_identifier ON mall.auth_attempts (kind, identifier, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip ON mall.auth_attempts (kind, ip, created_at);

CREATE TABLE IF NOT EXISTS mall.audit_log (
    id BIGSERIAL PRIMARY KEY,
    actor_id INTEGER REFERENCES mall.users(id) ON DELETE SET NULL,
    actor_label TEXT,
    action VARCHAR(60) NOT NULL,
    target_type VARCHAR(40),
    target_id TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE mall.audit_log
    ADD COLUMN IF NOT EXISTS actor_id INTEGER REFERENCES mall.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS actor_label TEXT,
    ADD COLUMN IF NOT EXISTS target_type VARCHAR(40),
    ADD COLUMN IF NOT EXISTS target_id TEXT,
    ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;
CREATE INDEX IF NOT EXISTS idx_audit_created ON mall.audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action ON mall.audit_log (action);

-- ---------------------------------------------------------------------------
-- Store ownership, claims, promotions, favourites, review replies.
-- ---------------------------------------------------------------------------
ALTER TABLE mall.stores
    ADD COLUMN IF NOT EXISTS owner_id INTEGER REFERENCES mall.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_stores_owner ON mall.stores (owner_id);

CREATE TABLE IF NOT EXISTS mall.store_claims (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES mall.users(id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES mall.stores(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
    message TEXT,
    review_note TEXT,
    reviewed_by INTEGER REFERENCES mall.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE mall.store_claims
    ADD COLUMN IF NOT EXISTS store_id INTEGER REFERENCES mall.stores(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS review_note TEXT,
    ADD COLUMN IF NOT EXISTS reviewed_by INTEGER REFERENCES mall.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'mall' AND table_name = 'store_claims' AND column_name = 'store_number'
    ) THEN
        UPDATE mall.store_claims c
        SET store_id = s.id
        FROM mall.stores s
        WHERE c.store_id IS NULL AND c.store_number = s.store_id;
        ALTER TABLE mall.store_claims ALTER COLUMN store_number DROP NOT NULL;
    END IF;
END $$;
ALTER TABLE mall.store_claims ALTER COLUMN store_id SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_claims_pending
    ON mall.store_claims (user_id, store_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_claims_status ON mall.store_claims (status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_store_details_store ON mall.store_details (store_id);
ALTER TABLE mall.store_details ADD COLUMN IF NOT EXISTS image TEXT;

ALTER TABLE mall.reviews
    ADD COLUMN IF NOT EXISTS owner_reply TEXT,
    ADD COLUMN IF NOT EXISTS owner_replied_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_user_store ON mall.reviews (user_id, store_id);

CREATE TABLE IF NOT EXISTS mall.promotions (
    id SERIAL PRIMARY KEY,
    store_id INTEGER NOT NULL REFERENCES mall.stores(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    description TEXT,
    discount_label VARCHAR(40),
    starts_on DATE NOT NULL DEFAULT CURRENT_DATE,
    ends_on DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_by INTEGER REFERENCES mall.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT promotions_dates_check CHECK (ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS idx_promotions_store ON mall.promotions (store_id);
DROP TRIGGER IF EXISTS update_promotions_updated_at ON mall.promotions;
CREATE TRIGGER update_promotions_updated_at BEFORE UPDATE ON mall.promotions
    FOR EACH ROW EXECUTE FUNCTION mall.update_updated_at_column();

CREATE TABLE IF NOT EXISTS mall.favorites (
    user_id INTEGER NOT NULL REFERENCES mall.users(id) ON DELETE CASCADE,
    store_id INTEGER NOT NULL REFERENCES mall.stores(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, store_id)
);
ALTER TABLE mall.favorites
    ADD COLUMN IF NOT EXISTS store_id INTEGER REFERENCES mall.stores(id) ON DELETE CASCADE;
DO $$
DECLARE
    favorites_pk TEXT;
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'mall' AND table_name = 'favorites' AND column_name = 'store_number'
    ) THEN
        UPDATE mall.favorites f
        SET store_id = s.id
        FROM mall.stores s
        WHERE f.store_id IS NULL AND f.store_number = s.store_id;

        SELECT c.conname INTO favorites_pk
        FROM pg_constraint c
        WHERE c.conrelid = 'mall.favorites'::regclass
          AND c.contype = 'p'
          AND pg_get_constraintdef(c.oid) LIKE '%store_number%';

        IF favorites_pk IS NOT NULL THEN
            EXECUTE format('ALTER TABLE mall.favorites DROP CONSTRAINT %I', favorites_pk);
        END IF;

        ALTER TABLE mall.favorites ALTER COLUMN store_number DROP NOT NULL;
    END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS uq_favorites_user_store
    ON mall.favorites (user_id, store_id) WHERE store_id IS NOT NULL;

COMMIT;
