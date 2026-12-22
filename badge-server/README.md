# Eucord Shared Badge, Asset & Release Server

Cloudflare Worker + KV backend powering Eucord's shared badge directory, custom badge image uploads, and SHA-256 verified update manifests.

## Endpoints

- `GET /health` — Server status
- `GET /badges` — Shared user badges map
- `POST /badges/upload` — Rate-limited custom badge image upload (PNG/GIF/WebP/JPEG, <= 256 KB)
- `GET /badge-asset/:id` — Immutable cached badge image asset
- `POST /badges/request` — Submit a custom badge request for review
- `PUT /badges`, `GET /badges/requests`, `POST /badges/requests/resolve`, `PUT /release` — Admin-key authenticated owner routes
- `GET /release/version.json` — Verified release manifest for auto-updates
