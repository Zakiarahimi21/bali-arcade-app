# BALI - ARCADE

An interactive indoor mall map and shop directory for BALI - ARCADE. The
application is built with Next.js and React, uses Leaflet for the map, and
stores mall, account, and shop data in PostgreSQL.

The Next.js app serves the public map, account pages, dashboards, and API.
PostgreSQL with PostGIS provides the persistent data store and map geometry.

## Features

- **Public map:** browse mall spaces, search for shops and facilities, and view
  shop details, promotions, and reviews.
- **Visitors:** create an account, save favorite shops, write reviews, and
  manage profile and security settings.
- **Shopkeepers:** request shops for administrator approval, then manage
  approved shop pages, promotions, and review replies.
- **Administrators:** review shop claims, manage users and stores, moderate
  reviews, view activity, and monitor account and mall statistics.

Administrator accounts are created from the server terminal. They cannot be
created through public sign-up.

## Technology

- Next.js 15 App Router and React 19
- Leaflet
- PostgreSQL and PostGIS
- Node.js and npm

## Requirements

- Node.js 18.18 or newer
- npm
- PostgreSQL with the PostGIS extension available

Run the commands below from the project directory containing `package.json`.

## Local setup

### 1. Install dependencies

```powershell
npm install
```

### 2. Prepare the database

If you are restoring the supplied database backup and the database does not
already exist:

```powershell
createdb -U postgres bali_arcade
psql -U postgres -d bali_arcade -f database/bali_arcade.sql
```

If the database has already been created and populated, do not restore the
backup over it. The authentication migration expects the base `mall` tables
and store data to exist first.

### 3. Configure the application

Create `.env.local` from the example and set the PostgreSQL credentials:

```powershell
Copy-Item .env.example .env.local
```

The example includes these settings:

```dotenv
DB_USER=postgres
DB_PASS=your_password
DB_HOST=localhost
DB_NAME=bali_arcade
DB_PORT=5432
APP_URL=http://localhost:3000
TRUST_PROXY=false
```

Keep `.env.local` private. It is excluded by `.gitignore`; never commit database
credentials or other secrets.

### 4. Apply application migrations

```powershell
npm run db:migrate
```

This applies `database/auth_schema.sql`. It is safe to rerun and adds the
account, session, audit, shop-claim, promotion, review, and favorite features.
It also migrates legacy audit, claim, and favorite table columns to the names
used by the current application.

### 5. Create an administrator

```powershell
npm run create-admin
```

The script interactively asks for an email, name, and password. Password input
is hidden. Administrator passwords must be at least 14 characters and meet the
application password policy.

Run the command again with a different email to create another administrator.
Using an existing administrator email resets that account's password and
revokes its active sessions. This is also the supported way to reset an
administrator password.

### 6. Start the development server

```powershell
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Sign in or create a
visitor/shopkeeper account at `/login`.

For a production build:

```powershell
npm run build
npm start
```

## Application pages

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Interactive mall map |
| `/login` | Public | Sign in or create a visitor/shopkeeper account |
| `/account` | Signed-in users | Profile, password, sessions, and saved shops |
| `/dashboard` | Shopkeepers | Shop performance and claim requests |
| `/dashboard/shop` | Shopkeepers | Edit approved shop pages |
| `/dashboard/promotions` | Shopkeepers | Manage promotions |
| `/dashboard/reviews` | Shopkeepers | Read and reply to reviews |
| `/admin` | Administrators | Mall and account overview |
| `/admin/claims` | Administrators | Approve or reject shop claims |
| `/admin/users` | Administrators | Search and manage user accounts |
| `/admin/stores` | Administrators | Edit spaces and assign shop owners |
| `/admin/reviews` | Administrators | Moderate reviews |
| `/admin/audit` | Administrators | Review sign-in and administrative activity |

### Shopkeeper approval flow

1. A user signs up as a shopkeeper and selects an available shop unit.
2. The account is created, and the shop request is recorded as pending.
3. An administrator reviews the request under **Shop claims**.
4. Once approved, the shopkeeper can manage the assigned shop. Shopkeepers can
   request additional units later.

## API overview

All API responses use JSON unless noted otherwise.

### Public map and shop data

- `GET /api/health`
- `GET /api/floors`
- `GET /api/map/:floor`
- `GET /api/stores?floor=0`
- `GET /api/stores/:id`
- `GET /api/search?q=keyword`
- `GET /api/categories`
- `GET /api/stats`
- `GET /api/stores/:id/public`

### Authentication and account

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/change-password`
- `PATCH /api/auth/profile`
- `GET` and `DELETE /api/auth/sessions`
- `GET /api/auth/available-stores`

### Visitor and shopkeeper features

- `PUT` and `DELETE /api/stores/:id/reviews`
- `PUT` and `DELETE /api/stores/:id/favorite`
- `GET /api/favorites`
- Shopkeeper APIs under `/api/shop` for overviews, assigned shops, promotions,
  reviews, replies, and shop claims.

### Administrator features

- Administrator APIs under `/api/admin` for overviews, users, claims, stores,
  reviews, and audit events.

Authenticated write requests require a valid session and CSRF token. The
browser API client attaches the token automatically. Public sign-in and sign-up
requests do not require an existing session.

## Database

The application uses the `mall` PostgreSQL schema. The original mall data and
map geometry are supplied separately from the account and dashboard schema.
Run `npm run db:migrate` after restoring or creating the base mall database.

`database/auth_schema.sql` manages:

- User roles, profiles, and account status
- Sessions and login/sign-up rate-limit records
- Audit events
- Store ownership and shop claims
- Shop details, promotions, reviews, review replies, and favorites

The database connection is server-side and reads the `DB_*` environment
variables. Do not expose credentials through `NEXT_PUBLIC_*` variables.

## Security and operations

- Passwords are stored using `scrypt` with a unique random salt.
- Visitor/shopkeeper passwords require at least 12 characters; administrator
  passwords require at least 14. The server checks strength and rejects common
  passwords, sequences, and passwords containing the user's name or email.
- Session tokens are random, stored in the database only as SHA-256 hashes, and
  sent in `HttpOnly` cookies. Administrators have shorter session lifetimes.
- Five failed sign-ins for an account trigger a 15-minute lockout. Additional
  limits apply per IP address.
- Authenticated writes use same-origin and CSRF checks. API routes enforce
  roles and ownership on the server.
- Security headers, a nonce-based Content Security Policy, and no-store
  caching are configured for private pages and API responses.
- Sign-ins, failed sign-ins, sign-ups, and administrative or shop changes are
  recorded in the audit log.

### Deployment notes

- Use HTTPS in production and set `APP_URL` to the public site URL.
- Set `TRUST_PROXY=true` only when a trusted reverse proxy overwrites
  `X-Forwarded-For`.
- For plain HTTP on a trusted private network, set `COOKIE_SECURE=false`.
- Use a dedicated PostgreSQL account with a strong password and only the
  privileges the application needs.
- Back up the database securely. Review SQL backups before publishing them;
  they may contain application data.

## Known limitations

- Email verification and self-service password recovery are not implemented.
  An administrator can reset an administrator password with
  `npm run create-admin`.
- Multi-factor authentication is not implemented.
- Rate limiting is stored in PostgreSQL and is intended for a single
  application deployment. Higher-scale deployments may need a shared rate-limit
  service.
- Shop images are stored in the database. Larger deployments may benefit from
  object storage.

## Project structure

```text
app/
  account/       Profile and security pages
  admin/         Administrator dashboard
  api/           Next.js Route Handlers
  components/    Map, account, and dashboard UI
  dashboard/     Shopkeeper dashboard
  login/         Sign-in and sign-up page
database/        SQL schemas, map data, and import tools
lib/             Database, API, validation, and authentication helpers
public/          Static images and icons
scripts/         Database migration and administrator management
middleware.js    Request middleware and route handling
next.config.mjs  Application security headers
```
