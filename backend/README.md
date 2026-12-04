# Stockanize WMS — Backend (Phase 1)

White-label Multi-Tenant **Warehouse Management System** — Node.js + Express + PostgreSQL + Prisma.

- Swagger UI: **`/api/docs`**
- OpenAPI JSON: **`/api/docs.json`**
- Health check: **`/health`**

## Architecture
```
src/
├── app.js                # Express app: helmet, cors, compression, rate-limit, audit, routes, error handler
├── server.js             # Bootstrap: starts listener, graceful shutdown
├── config/               # env config, Prisma client, Swagger spec
├── middlewares/          # auth (JWT + RBAC), validate (Zod), error, audit, rateLimiter
├── validators/           # Zod schemas per module
├── repositories/         # Prisma queries (data-access layer)
├── services/             # Business logic
│   ├── auth.service.js
│   ├── warehouse.service.js
│   ├── customer.service.js
│   ├── inventory.service.js
│   ├── dispatch.service.js
│   ├── invoice.service.js
│   ├── platformBilling.service.js
│   ├── mailer.service.js      # Nodemailer (SMTP) + templates
│   └── whatsapp.service.js    # wa.me deep-link builder
├── controllers/          # Thin HTTP layer
├── routes/               # Express routers (with OpenAPI JSDoc)
└── utils/                # apiResponse, ApiError, jwt, generators, pagination, asyncHandler
prisma/
├── schema.prisma
└── seed.js               # Idempotent: roles + super admin + cost_per_customer
```

## Runtime notes
- Supervisor runs `uvicorn server:app --port 8001` (read-only supervisor config).
- `server.py` is a **thin Python proxy** — it spawns `node src/server.js` on port 8002 and forwards HTTP requests. A watchdog restarts Node if it crashes.
- PostgreSQL 15 also runs under supervisor (see `/etc/supervisor/conf.d/postgres.conf`).

## Environment (`/app/backend/.env`)
Key vars (see file for full list):
- `DATABASE_URL` — swap to any hosted Postgres (Neon/Supabase/RDS).
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_RESET_SECRET` — **change in production**.
- `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD` — seed values (re-run `node prisma/seed.js` after change).
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` — Nodemailer.
- `DEFAULT_COST_PER_CUSTOMER`, `DEFAULT_GST_PERCENT`.
- `WAREHOUSE_LOGIN_URL`, `APP_MOBILE_DOWNLOAD_URL` — links used in welcome emails / WhatsApp messages.

## Local commands
```bash
cd /app/backend
yarn install
npx prisma generate
npx prisma db push          # Sync schema without migrations (dev)
# OR: npx prisma migrate dev --name init
node prisma/seed.js         # Seed roles + super admin
sudo supervisorctl restart backend
tail -f /var/log/supervisor/backend.err.log /var/log/supervisor/backend.out.log
```

## Response format
```json
{
  "success": true,
  "message": "OK",
  "data": { /* payload */ },
  "meta":   { "pagination": { "page": 1, "limit": 20, "total": 42, "totalPages": 3 } }
}
```
Errors:
```json
{ "success": false, "error": { "code": "FORBIDDEN", "message": "…", "details": null } }
```

## WhatsApp share
No third-party API. When you create a warehouse or customer, the response includes:
```json
{ "whatsappShareUrl": "https://wa.me/91XXXXXXXXXX?text=…encoded message…" }
```
The frontend renders a **"Share via WhatsApp"** button using this URL. Clicking it opens the user's own WhatsApp with the pre-filled welcome message + credentials.

## Sample E2E flow (curl)
```bash
API=http://localhost:8001

# 1. Super Admin login
curl -s -X POST $API/api/auth/super-admin/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@stockanize.in","password":"Stock@2026Admin!"}'

# 2. Create warehouse (returns credentials + WhatsApp share URL)
# 3. Warehouse Admin login using those credentials
# 4. Create customer, create inventory
# 5. Customer login → view inventory → create dispatch
# 6. Warehouse Admin: approve → complete (auto-generates GST invoice) → mark-paid
# 7. Super Admin: generate monthly platform invoices → mark-paid
```

See `/api/docs` for the full Swagger UI (persistAuthorization enabled — paste your bearer token once).
