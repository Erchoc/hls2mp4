# Mochi 🍡
HLS (m3u8) → lossless MP4 manager. Expo app + promo site.

- `app/` – Expo (SDK 58) app. `cd app && npm i && npx expo start` (Expo Go works).
- `site/` – Cloudflare Workers static site → https://mochi.longye.dev (`cd site && npx wrangler deploy`).
- `brand/` – icon source.

Lossless: TS segments are remuxed to fragmented MP4 with mux.js (no re-encode); fMP4 segments are concatenated.
Not supported: AES/DRM-encrypted streams, live streams, separate audio renditions.
