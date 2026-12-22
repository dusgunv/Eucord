/**
 * Eucord Shared Badge & Release Manifest Server (Cloudflare Worker + KV).
 *
 * - Public read-only endpoints:
 *   - GET /health
 *   - GET /badges
 *   - GET /equibadges
 *   - GET /release/version.json
 * - Public queued submission endpoint (never modifies `users` directly):
 *   - POST /badges/request (rate-limited by hashed IP, strict reserved-word guard)
 * - Owner-only endpoints (PUT /badges, PUT /release, GET /badges/requests,
 *   POST /badges/requests/resolve) require the secret `adminKey` (header
 *   `X-Eucord-Admin-Key` or body `adminKey` for JSON routes) whose SHA-256
 *   hex digest matches the Worker secret `env.ADMIN_KEY_HASH` (checked via
 *   `crypto.subtle.timingSafeEqual`). Fails closed (503) if unset.
 * - Regular users CANNOT directly modify shared badges or publish releases.
 * - Never accepts or stores Discord authorization tokens.
 * - Role terms are prefixed with `Eucord ` to avoid impersonating official
 *   Discord Staff / Moderator / Partner / Nitro badges.
 */

const OWNER_ID = "883697863710887936";
const MAX_BODY_BYTES = 128 * 1024;
const MAX_REQUEST_BODY_BYTES = 16 * 1024;
const MAX_BADGES_PER_USER = 16;
const MAX_CUSTOM_BADGES_PER_USER = 3;
const MAX_PENDING_REQUESTS = 30;
const MAX_REQUESTS_PER_HOUR = 3;
const REQUEST_RL_TTL_SECONDS = 3600;
const MAX_NAME_LEN = 64;
const MAX_DESC_LEN = 200;
const MAX_INFO_LABEL_LEN = 40;
const MAX_NOTICE_LEN = 280;
const MAX_LINK_LABEL_LEN = 64;
const MAX_URL_LEN = 1024;
const MAX_VERSION_LEN = 64;
const MAX_NOTES_LEN = 1000;
const MAX_RELEASE_PLUGINS = 200;
const DEFAULT_BADGE_TEXT = "Badge provided by Eucord.";

const ALLOWED_RELEASE_HOSTS = new Set([
  "github.com",
  "objects.githubusercontent.com",
  "release-assets.githubusercontent.com",
  "raw.githubusercontent.com",
  "eucord-badges.camexilekod.workers.dev",
]);

const ROLE_TERMS = [
  "staff", "employee", "moderator", "admin", "partner", "nitro",
  "developer", "dev", "team", "contributor", "donor", "donator",
  "support", "founder", "owner", "yetkili", "kurucu", "mod",
];

const RESERVED_SUBSTRINGS = [
  "eucord", "discord", "phoenix",
  "hypesquad", "bughunter", "automod", "nitro", "cofounder", "founder", "owner",
  "developer", "moderator", "administrator", "admin", "staff", "employee", "official",
  "verified", "partner", "booster", "supporter", "contributor", "donator", "early",
  "kurucu", "yetkili", "sahip", "yonetici", "gelistirici", "resmi", "onayli", "clyde",
];

const RESERVED_TOKENS = new Set([
  "vip", "dev", "mod", "team", "support", "donor", "boost", "bot", "system",
  "ekip", "destek", "og",
]);

const IMPERSONATION_PHRASES = [
  "eucordowner", "eucordvip", "eucordstaff", "eucordadmin", "eucorddev",
  "eucordfounder", "eucordofficial", "discordstaff", "discordadmin",
  "discordowner", "discordpartner", "discordnitro", "discordofficial",
  "officialeucord", "officialdiscord",
];

const LEET_MAP = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "8": "b",
  "@": "a",
  "$": "s",
  "!": "i",
  "|": "i",
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, X-Eucord-Admin-Key",
};

function json(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function prefixRoleTerm(raw, maxLen) {
  const clean = String(raw ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
  if (!clean) return "";
  const lower = clean.toLowerCase();
  const isRole = ROLE_TERMS.some((term) =>
    new RegExp(`(^|[^a-z0-9])${term}([^a-z0-9]|$)`, "i").test(lower)
  );
  if (isRole && !lower.startsWith("eucord")) {
    return `Eucord ${clean}`.slice(0, maxLen);
  }
  return clean;
}

function sanitizeName(raw) {
  return prefixRoleTerm(raw, MAX_NAME_LEN);
}

function sanitizeInfoLabel(raw) {
  return prefixRoleTerm(raw, MAX_INFO_LABEL_LEN);
}

function sanitizeSingleLine(raw, maxLen) {
  return String(raw ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
}

function sanitizeRarity(raw, fallback = 5) {
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= 1 && n <= 5 ? n : fallback;
}

function normalizeForFilter(raw) {
  let s = String(raw ?? "").toLowerCase();
  s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  s = s.replace(/[\u0130\u0131]/g, "i");
  s = s.replace(/[0134578@$!|]/g, (ch) => LEET_MAP[ch] || ch);
  const spaced = s.replace(/[^a-z0-9]+/g, " ").trim();
  const collapsed = s.replace(/[^a-z0-9]+/g, "");
  return { spaced, collapsed };
}

function findReservedTerm(raw) {
  const { spaced, collapsed } = normalizeForFilter(raw);
  if (!collapsed) return null;
  for (const term of RESERVED_SUBSTRINGS) {
    if (collapsed.includes(term)) return term;
  }
  const tokens = spaced ? spaced.split(" ") : [];
  for (const tok of tokens) {
    if (RESERVED_TOKENS.has(tok)) return tok;
  }
  return null;
}

function hasImpersonationPhrase(raw) {
  const { collapsed } = normalizeForFilter(raw);
  if (!collapsed) return false;
  return IMPERSONATION_PHRASES.some((phrase) => collapsed.includes(phrase));
}

function sanitizeObtainedAt(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/.test(s)) {
    return s;
  }
  return "";
}

function validHttps(raw) {
  const s = String(raw ?? "").trim();
  if (!s.startsWith("https://") || s.length < 12 || s.length > MAX_URL_LEN) return null;
  if (/\s/.test(s)) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" || u.username || u.password || !u.hostname) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function validReleaseUrl(raw) {
  const clean = validHttps(raw);
  if (!clean) return null;
  try {
    const u = new URL(clean);
    if (!ALLOWED_RELEASE_HOSTS.has(u.hostname.toLowerCase())) return null;
    return clean;
  } catch {
    return null;
  }
}

function validSha256(raw) {
  const s = String(raw ?? "").trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(s) ? s : null;
}

function validReleaseAsset(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const url = validReleaseUrl(raw.url);
  const sha256 = validSha256(raw.sha256);
  if (!url || !sha256) return null;
  const out = { url, sha256 };
  if (raw.size !== undefined && raw.size !== null) {
    const size = Number(raw.size);
    if (!Number.isInteger(size) || size <= 0 || size > 128 * 1024 * 1024) return null;
    out.size = size;
  }
  return out;
}

async function sha256Bytes(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return new Uint8Array(digest);
}

async function sha256Hex(text) {
  const bytes = await sha256Bytes(text);
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function fromHex(hex) {
  if (typeof hex !== "string" || !/^[0-9a-f]{64}$/i.test(hex.trim())) return null;
  const clean = hex.trim();
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function readJsonBody(request, maxBytes) {
  const contentLength = Number(request.headers.get("Content-Length") || "0");
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { error: json({ error: "Payload too large" }, 413) };
  }

  let rawText;
  if (request.body && typeof request.body.getReader === "function") {
    const reader = request.body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = value instanceof Uint8Array ? value : new Uint8Array(value);
        total += chunk.byteLength;
        if (total > maxBytes) {
          try { await reader.cancel(); } catch {}
          return { error: json({ error: "Payload too large" }, 413) };
        }
        chunks.push(chunk);
      }
    } finally {
      try { reader.releaseLock(); } catch {}
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    rawText = new TextDecoder().decode(merged);
  } else {
    rawText = await request.text();
    if (new TextEncoder().encode(rawText).byteLength > maxBytes) {
      return { error: json({ error: "Payload too large" }, 413) };
    }
  }

  let payload;
  try {
    payload = JSON.parse(rawText);
  } catch {
    return { error: json({ error: "Invalid JSON" }, 400) };
  }

  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { error: json({ error: "Invalid payload" }, 400) };
  }

  return { payload };
}

async function verifyAdminKey(request, bodyKey, env) {
  const expectedHash = fromHex(env.ADMIN_KEY_HASH);
  if (!expectedHash) {
    return json({ error: "Server admin key is not configured" }, 503, { "Cache-Control": "no-store" });
  }

  const headerKey = request.headers.get("X-Eucord-Admin-Key") || "";
  const adminKey = String(headerKey || bodyKey || "").trim();
  if (adminKey.length < 24 || adminKey.length > 256) {
    return json({ error: "Forbidden" }, 403, { "Cache-Control": "no-store" });
  }

  const actualHash = await sha256Bytes(adminKey);
  if (!crypto.subtle.timingSafeEqual(expectedHash, actualHash)) {
    return json({ error: "Forbidden" }, 403, { "Cache-Control": "no-store" });
  }

  return null;
}

async function readAuthenticatedJson(request, env) {
  if (!fromHex(env.ADMIN_KEY_HASH)) {
    return { error: json({ error: "Server admin key is not configured" }, 503, { "Cache-Control": "no-store" }) };
  }

  const parsed = await readJsonBody(request, MAX_BODY_BYTES);
  if (parsed.error) return parsed;

  const authError = await verifyAdminKey(request, parsed.payload.adminKey, env);
  if (authError) return { error: authError };

  return { payload: parsed.payload };
}

async function handleGet(env) {
  const stored = await env.BADGES.get("users", "json");
  const users = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  return json({ users }, 200, { "Cache-Control": "public, max-age=30" });
}

async function handleGetEquibadges(env) {
  const stored = await env.BADGES.get("users", "json");
  const users = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const out = {};
  for (const [uid, list] of Object.entries(users)) {
    if (!Array.isArray(list) || !list.length) continue;
    out[uid] = list
      .filter((b) => b && typeof b.name === "string" && typeof b.url === "string")
      .map((b) => ({ tooltip: b.name, badge: b.url }));
  }
  return json(out, 200, { "Cache-Control": "public, max-age=60" });
}

async function handlePutBadges(request, env) {
  const auth = await readAuthenticatedJson(request, env);
  if (auth.error) return auth.error;
  const { payload } = auth;

  const userId = String(payload.userId ?? "").trim();
  const badges = payload.badges;

  if (!/^\d{15,22}$/.test(userId)) {
    return json({ error: "Invalid userId" }, 400);
  }
  if (!Array.isArray(badges) || badges.length > MAX_BADGES_PER_USER) {
    return json({ error: "Invalid badges list" }, 400);
  }

  const clean = [];
  const seen = new Set();
  for (const item of badges) {
    if (!item || typeof item !== "object") continue;
    const name = sanitizeName(item.name);
    const url = validHttps(item.url);
    if (!name || !url || seen.has(url)) continue;
    seen.add(url);
    const entry = { name, url, rarity: sanitizeRarity(item.rarity) };
    const description = sanitizeSingleLine(item.description, MAX_DESC_LEN);
    if (description) entry.description = description;
    const infoLabel = sanitizeInfoLabel(item.infoLabel);
    if (infoLabel && infoLabel.toLowerCase() !== "eucord") entry.infoLabel = infoLabel;
    const noticeText = sanitizeSingleLine(item.noticeText, MAX_NOTICE_LEN);
    if (noticeText) entry.noticeText = noticeText;
    const linkLabel = sanitizeSingleLine(item.linkLabel, MAX_LINK_LABEL_LEN);
    const linkUrl = item.linkUrl ? validHttps(item.linkUrl) : null;
    if (item.linkUrl && !linkUrl) {
      return json({ error: "Invalid linkUrl (must be https://)" }, 400);
    }
    if (linkLabel && linkUrl) {
      entry.linkLabel = linkLabel;
      entry.linkUrl = linkUrl;
    } else if (linkUrl && !linkLabel) {
      entry.linkLabel = "Learn more";
      entry.linkUrl = linkUrl;
    }
    const obtainedAt = sanitizeObtainedAt(item.obtainedAt);
    if (obtainedAt) entry.obtainedAt = obtainedAt;
    if (item.source === "custom") entry.source = "custom";
    clean.push(entry);
    if (clean.length >= MAX_BADGES_PER_USER) break;
  }

  const stored = await env.BADGES.get("users", "json");
  const users = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  if (clean.length > 0) {
    users[userId] = clean;
  } else {
    delete users[userId];
  }
  await env.BADGES.put("users", JSON.stringify(users));

  return json({ ok: true, userId, count: clean.length, badges: clean }, 200, { "Cache-Control": "no-store" });
}

async function readUsersMap(env) {
  const stored = await env.BADGES.get("users", "json");
  return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
}

async function readBadgeRequests(env) {
  const stored = await env.BADGES.get("badge_requests", "json");
  return Array.isArray(stored) ? stored : [];
}

function generateRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let out = "";
  for (let i = 0; i < bytes.length; i += 1) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

async function handlePostBadgeRequest(request, env) {
  if (!env.BADGES) {
    return json({ error: "BADGES KV binding not configured" }, 500);
  }

  const parsed = await readJsonBody(request, MAX_REQUEST_BODY_BYTES);
  if (parsed.error) return parsed.error;
  const { payload } = parsed;

  const userId = String(payload.userId ?? "").trim();
  if (!/^\d{15,22}$/.test(userId)) {
    return json({ error: "Invalid userId" }, 400, { "Cache-Control": "no-store" });
  }
  if (userId === OWNER_ID) {
    return json({ error: "Cannot submit requests for the owner account." }, 403, { "Cache-Control": "no-store" });
  }

  const rawIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  const ipHash = (await sha256Hex(rawIp)).slice(0, 32);
  const rlKey = `rl:req:${ipHash}`;
  const rawCount = await env.BADGES.get(rlKey);
  const count = Number.parseInt(String(rawCount ?? "0"), 10) || 0;
  if (count >= MAX_REQUESTS_PER_HOUR) {
    return json({ error: "Too many badge requests. Try again later." }, 429, { "Cache-Control": "no-store" });
  }

  const rawName = String(payload.name ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (!rawName || rawName.length > MAX_NAME_LEN) {
    return json({ error: "Badge name must be 1 to 64 characters." }, 400, { "Cache-Control": "no-store" });
  }
  if (findReservedTerm(rawName)) {
    return json({ error: "Badge name contains a reserved or restricted word." }, 400, { "Cache-Control": "no-store" });
  }

  const url = validHttps(payload.url);
  if (!url) {
    return json({ error: "Invalid badge image URL (must be https://)." }, 400, { "Cache-Control": "no-store" });
  }

  const rarity = sanitizeRarity(payload.rarity, 3);

  const rawDesc = String(payload.description ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (rawDesc.length > MAX_DESC_LEN) {
    return json({ error: "Description must be 200 characters or fewer." }, 400, { "Cache-Control": "no-store" });
  }
  const rawNotice = String(payload.noticeText ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (rawNotice.length > MAX_NOTICE_LEN) {
    return json({ error: "Note must be 280 characters or fewer." }, 400, { "Cache-Control": "no-store" });
  }
  if (hasImpersonationPhrase(rawDesc) || hasImpersonationPhrase(rawNotice)) {
    return json({ error: "Description or note contains a restricted official phrase." }, 400, { "Cache-Control": "no-store" });
  }

  const users = await readUsersMap(env);
  const existing = Array.isArray(users[userId]) ? users[userId] : [];
  if (existing.filter((b) => b && b.source === "custom").length >= MAX_CUSTOM_BADGES_PER_USER) {
    return json({ error: "Maximum of 3 custom badges per user reached." }, 400, { "Cache-Control": "no-store" });
  }
  if (existing.some((b) => b && b.url === url)) {
    return json({ error: "You already have this badge." }, 409, { "Cache-Control": "no-store" });
  }

  const requests = await readBadgeRequests(env);
  if (requests.length >= MAX_PENDING_REQUESTS) {
    return json({ error: "Request queue is full. Please try again later." }, 429, { "Cache-Control": "no-store" });
  }
  if (requests.some((r) => r && r.userId === userId)) {
    return json({ error: "You already have a pending badge request." }, 409, { "Cache-Control": "no-store" });
  }

  const id = generateRequestId();
  const createdAt = new Date().toISOString();
  const entry = {
    id,
    userId,
    name: rawName,
    url,
    rarity,
    description: rawDesc || DEFAULT_BADGE_TEXT,
    noticeText: rawNotice || DEFAULT_BADGE_TEXT,
    obtainedAt: createdAt.slice(0, 10),
    createdAt,
  };

  requests.push(entry);
  await env.BADGES.put("badge_requests", JSON.stringify(requests));
  await env.BADGES.put(rlKey, String(count + 1), { expirationTtl: REQUEST_RL_TTL_SECONDS });

  return json({ ok: true, id, status: "pending" }, 201, { "Cache-Control": "no-store" });
}

async function handleGetBadgeRequests(request, env) {
  const authError = await verifyAdminKey(request, "", env);
  if (authError) return authError;

  const requests = await readBadgeRequests(env);
  return json({ ok: true, requests }, 200, { "Cache-Control": "no-store" });
}

async function handleResolveBadgeRequest(request, env) {
  const auth = await readAuthenticatedJson(request, env);
  if (auth.error) return auth.error;
  const { payload } = auth;

  const action = String(payload.action ?? "").trim();
  if (action === "clear_all") {
    await env.BADGES.put("badge_requests", JSON.stringify([]));
    return json({ ok: true, cleared: true, remaining: 0 }, 200, { "Cache-Control": "no-store" });
  }
  if (action !== "approve" && action !== "reject") {
    return json({ error: "Invalid action (must be approve, reject, or clear_all)" }, 400, { "Cache-Control": "no-store" });
  }

  const id = String(payload.id ?? "").trim();
  if (!id || id.length > 128) {
    return json({ error: "Invalid request id" }, 400, { "Cache-Control": "no-store" });
  }

  const requests = await readBadgeRequests(env);
  const idx = requests.findIndex((r) => r && r.id === id);
  if (idx === -1) {
    return json({ error: "Request not found" }, 404, { "Cache-Control": "no-store" });
  }

  const req = requests[idx];
  const remainingRequests = requests.filter((_, i) => i !== idx);

  if (action === "approve") {
    const targetUserId = String(req.userId ?? "").trim();
    const cleanName = sanitizeSingleLine(req.name, MAX_NAME_LEN);
    const cleanUrl = validHttps(req.url);
    if (!/^\d{15,22}$/.test(targetUserId) || !cleanName || !cleanUrl) {
      return json({ error: "Stored request is invalid" }, 400, { "Cache-Control": "no-store" });
    }

    const users = await readUsersMap(env);
    const existing = Array.isArray(users[targetUserId]) ? users[targetUserId] : [];
    const hasOwnerWithSameUrl = existing.some((b) => b && b.url === cleanUrl && b.source !== "custom");
    if (hasOwnerWithSameUrl) {
      return json({ error: "User already has an owner-assigned badge with this URL." }, 409, { "Cache-Control": "no-store" });
    }
    const alreadyHasUrl = existing.some((b) => b && b.url === cleanUrl);
    const customCount = existing.filter((b) => b && b.source === "custom").length;
    if (!alreadyHasUrl && customCount >= MAX_CUSTOM_BADGES_PER_USER) {
      return json({ error: "Maximum of 3 custom badges per user reached." }, 400, { "Cache-Control": "no-store" });
    }
    if (!alreadyHasUrl && existing.length >= MAX_BADGES_PER_USER) {
      return json({ error: "User has reached the maximum badge limit." }, 409, { "Cache-Control": "no-store" });
    }

    const badge = {
      name: cleanName,
      url: cleanUrl,
      rarity: sanitizeRarity(req.rarity, 3),
      description: sanitizeSingleLine(req.description, MAX_DESC_LEN) || DEFAULT_BADGE_TEXT,
      noticeText: sanitizeSingleLine(req.noticeText, MAX_NOTICE_LEN) || DEFAULT_BADGE_TEXT,
      obtainedAt: new Date().toISOString().slice(0, 10),
      source: "custom",
    };

    users[targetUserId] = [...existing.filter((b) => b && b.url !== badge.url), badge].slice(0, MAX_BADGES_PER_USER);
    await env.BADGES.put("users", JSON.stringify(users));
  }

  await env.BADGES.put("badge_requests", JSON.stringify(remainingRequests));
  return json({ ok: true, action, id, remaining: remainingRequests.length, userId: req.userId }, 200, { "Cache-Control": "no-store" });
}

const MAX_BADGE_ASSET_BYTES = 256 * 1024;
const MAX_UPLOADS_PER_HOUR = 6;

function decodeBase64ToBytes(b64) {
  try {
    const bin = atob(String(b64 || "").replace(/\s+/g, ""));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

function sniffBadgeMime(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return { ext: "gif", mime: "image/gif" };
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return { ext: "webp", mime: "image/webp" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  return null;
}

async function handleUploadBadgeAsset(request, env, origin) {
  const rawIp =
    request.headers.get("CF-Connecting-IP") ||
    request.headers.get("X-Forwarded-For")?.split(",")[0]?.trim() ||
    "unknown";
  const ipHash = (await sha256Hex(rawIp)).slice(0, 32);
  const rlKey = `rl:upload:${ipHash}`;
  const count = Number.parseInt(String((await env.BADGES.get(rlKey)) ?? "0"), 10) || 0;
  if (count >= MAX_UPLOADS_PER_HOUR) {
    return json({ error: "Too many badge image uploads. Try again later." }, 429, { "Cache-Control": "no-store" });
  }
  const parsed = await readJsonBody(request, 380 * 1024);
  if (parsed.error) return parsed.error;
  const dataUrl = String(parsed.payload.dataUrl ?? "");
  const sep = dataUrl.indexOf(";base64,");
  if (!dataUrl.startsWith("data:image/") || sep === -1) {
    return json({ error: "Expected a base64 image dataUrl." }, 400, { "Cache-Control": "no-store" });
  }
  const bytes = decodeBase64ToBytes(dataUrl.slice(sep + 8));
  if (!bytes || !bytes.length || bytes.length > MAX_BADGE_ASSET_BYTES) {
    return json({ error: "Badge image must be under 256 KB." }, 413, { "Cache-Control": "no-store" });
  }
  const fmt = sniffBadgeMime(bytes);
  if (!fmt) {
    return json({ error: "Only PNG, GIF, WebP, and JPEG images are supported." }, 400, { "Cache-Control": "no-store" });
  }
  const id = `${(await sha256Hex(dataUrl.slice(sep + 8))).slice(0, 20)}.${fmt.ext}`;
  await env.BADGES.put(`asset:${id}`, bytes.buffer, { metadata: { mime: fmt.mime } });
  await env.BADGES.put(rlKey, String(count + 1), { expirationTtl: REQUEST_RL_TTL_SECONDS });
  return json({ ok: true, id, url: `${origin}/badge-asset/${id}`, mime: fmt.mime, bytes: bytes.length }, 201, { "Cache-Control": "no-store" });
}

async function handleGetBadgeAsset(id, env) {
  if (!/^[0-9a-f]{12,40}\.(png|gif|webp|jpg)$/.test(id)) {
    return json({ error: "Invalid asset id" }, 400);
  }
  const res = await env.BADGES.getWithMetadata(`asset:${id}`, "arrayBuffer");
  if (!res || !res.value) {
    return json({ error: "Not found" }, 404);
  }
  const mime = res.metadata?.mime || "image/png";
  return new Response(res.value, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Cache-Control": "public, max-age=31536000, immutable",
      ...CORS_HEADERS,
    },
  });
}

async function handleGetRelease(env) {
  const stored = await env.BADGES.get("release", "json");
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return json({ ok: false, error: "No release published yet" }, 404, { "Cache-Control": "no-store" });
  }
  return json(stored, 200, { "Cache-Control": "public, max-age=60" });
}

async function handlePutRelease(request, env) {
  const auth = await readAuthenticatedJson(request, env);
  if (auth.error) return auth.error;
  const { payload } = auth;

  const version = sanitizeSingleLine(payload.version, MAX_VERSION_LEN);
  if (!version || !/^[0-9A-Za-z._-]+$/.test(version)) {
    return json({ error: "Invalid version" }, 400);
  }
  const dll = validReleaseAsset(payload.dll);
  if (!dll) {
    return json({ error: "Invalid dll asset (requires allowlisted https URL and 64-hex sha256)" }, 400);
  }
  const manifest = {
    version,
    publishedAt: new Date().toISOString(),
    dll,
  };
  const notes = sanitizeSingleLine(payload.notes, MAX_NOTES_LEN);
  if (notes) manifest.notes = notes;

  if (payload.exe !== undefined && payload.exe !== null) {
    const exe = validReleaseAsset(payload.exe);
    if (!exe) {
      return json({ error: "Invalid exe asset" }, 400);
    }
    manifest.exe = exe;
  }
  if (payload.installerUrl !== undefined && payload.installerUrl !== null && String(payload.installerUrl).trim()) {
    const installerUrl = validReleaseUrl(payload.installerUrl);
    if (!installerUrl) {
      return json({ error: "Invalid installerUrl" }, 400);
    }
    manifest.installerUrl = installerUrl;
  }
  if (payload.minVersion !== undefined && payload.minVersion !== null && String(payload.minVersion).trim()) {
    const minVersion = sanitizeSingleLine(payload.minVersion, MAX_VERSION_LEN);
    if (!/^[0-9A-Za-z._-]+$/.test(minVersion)) {
      return json({ error: "Invalid minVersion" }, 400);
    }
    manifest.minVersion = minVersion;
  }
  if (payload.plugins !== undefined && payload.plugins !== null) {
    if (typeof payload.plugins !== "object" || Array.isArray(payload.plugins)) {
      return json({ error: "Invalid plugins map" }, 400);
    }
    const entries = Object.entries(payload.plugins);
    if (entries.length > MAX_RELEASE_PLUGINS) {
      return json({ error: "Too many plugins" }, 400);
    }
    const plugins = {};
    for (const [rawName, rawAsset] of entries) {
      const fileName = String(rawName ?? "").trim();
      if (!/^[A-Za-z0-9._-]{1,64}\.js$/.test(fileName) || fileName.includes("..")) {
        return json({ error: `Invalid plugin filename: ${fileName}` }, 400);
      }
      const asset = validReleaseAsset(rawAsset);
      if (!asset) {
        return json({ error: `Invalid plugin asset: ${fileName}` }, 400);
      }
      plugins[fileName] = asset;
    }
    manifest.plugins = plugins;
  }

  await env.BADGES.put("release", JSON.stringify(manifest));
  return json({ ok: true, release: manifest }, 200, { "Cache-Control": "no-store" });
}

async function handleGetCatalogIndex(env) {
  const stored = await env.BADGES.get("catalog", "json");
  if (Array.isArray(stored) && stored.length > 0) {
    return json(stored, 200, { "Cache-Control": "public, max-age=120" });
  }
  const release = await env.BADGES.get("release", "json");
  const plugins = release && typeof release === "object" && release.plugins && typeof release.plugins === "object"
    ? release.plugins
    : {};
  const list = Object.keys(plugins)
    .filter((f) => /^[a-z0-9._-]+\.js$/i.test(f))
    .sort()
    .map((f) => {
      const name = f.replace(/\.js$/i, "");
      const title = name.replace(/^eucord-/, "").replace(/-/g, " ");
      return {
        name,
        description: `Original Eucord plugin: ${title}.`,
        format: "js",
      };
    });
  return json(list, 200, { "Cache-Control": "public, max-age=120" });
}

async function handleGetCatalogPlugin(fileName, env) {
  const clean = String(fileName || "").trim();
  if (!/^[A-Za-z0-9._-]{1,64}\.js$/.test(clean) || clean.includes("..")) {
    return json({ error: "Invalid plugin filename" }, 400);
  }
  const release = await env.BADGES.get("release", "json");
  const asset = release && release.plugins && release.plugins[clean];
  const targetUrl =
    (asset && validReleaseUrl(asset.url)) ||
    `https://github.com/dusgunv/Eucord/releases/download/updater-v2.0.0/${clean}`;
  const upstream = await fetch(targetUrl, {
    redirect: "follow",
    headers: { "User-Agent": "Eucord-Catalog-Worker/2.0" },
  });
  if (!upstream.ok) {
    return json({ error: `Plugin ${clean} unavailable (${upstream.status})` }, 404);
  }
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300",
      ...CORS_HEADERS,
    },
  });
}

async function handleGetCatalogVersion(env) {
  const release = await env.BADGES.get("release", "json");
  const version = (release && typeof release.version === "string" && release.version) || "2.0.0";
  return json(
    {
      loader: "0",
      eucord_version: version,
      loader_crcs: {},
      launcher_crcs: {},
      plugins: {},
      wasm_plugins: {},
      plugin_versions: {},
      discord_loaders: {},
    },
    200,
    { "Cache-Control": "public, max-age=60" },
  );
}

async function handlePutCatalog(request, env) {
  const auth = await readAuthenticatedJson(request, env);
  if (auth.error) return auth.error;
  const items = auth.payload.plugins;
  if (!Array.isArray(items) || items.length > MAX_RELEASE_PLUGINS) {
    return json({ error: "Invalid plugins array" }, 400);
  }
  const clean = [];
  for (const item of items) {
    if (!item || typeof item !== "object") continue;
    const name = sanitizeSingleLine(item.name, 64);
    const description = sanitizeSingleLine(item.description, MAX_DESC_LEN);
    if (!/^[a-z0-9._-]+$/i.test(name)) continue;
    clean.push({
      name,
      description: description || `Original Eucord plugin: ${name}.`,
      format: "js",
    });
  }
  await env.BADGES.put("catalog", JSON.stringify(clean));
  return json({ ok: true, count: clean.length }, 200, { "Cache-Control": "no-store" });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "GET" && path === "/health") {
      return json({ ok: true, mode: "owner-only", ownerId: OWNER_ID }, 200, { "Cache-Control": "no-store" });
    }

    if (!env.BADGES) {
      return json({ error: "BADGES KV binding not configured" }, 500);
    }

    if (path === "/" || path === "/badges") {
      if (request.method === "GET") return handleGet(env);
      if (request.method === "PUT") return handlePutBadges(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/badges/request") {
      if (request.method === "POST") return handlePostBadgeRequest(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/badges/requests") {
      if (request.method === "GET") return handleGetBadgeRequests(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/badges/requests/resolve") {
      if (request.method === "POST") return handleResolveBadgeRequest(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/badges/upload") {
      if (request.method === "POST") return handleUploadBadgeAsset(request, env, url.origin);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path.startsWith("/badge-asset/")) {
      if (request.method === "GET") return handleGetBadgeAsset(path.slice("/badge-asset/".length), env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/equibadges" || path === "/badges/flat") {
      if (request.method === "GET") return handleGetEquibadges(env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/catalog/plugins/index.json" || path === "/catalog/index.json") {
      if (request.method === "GET") return handleGetCatalogIndex(env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/catalog") {
      if (request.method === "GET") return handleGetCatalogIndex(env);
      if (request.method === "PUT") return handlePutCatalog(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path.startsWith("/catalog/plugins/")) {
      if (request.method === "GET") return handleGetCatalogPlugin(path.slice("/catalog/plugins/".length), env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/catalog/version.json") {
      if (request.method === "GET") return handleGetCatalogVersion(env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/catalog/discord.json") {
      if (request.method === "GET") return json({}, 200, { "Cache-Control": "public, max-age=300" });
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/release/version.json") {
      if (request.method === "GET") return handleGetRelease(env);
      return json({ error: "Method not allowed" }, 405);
    }

    if (path === "/release") {
      if (request.method === "GET") return handleGetRelease(env);
      if (request.method === "PUT") return handlePutRelease(request, env);
      return json({ error: "Method not allowed" }, 405);
    }

    return json({ error: "Not found" }, 404);
  },
};
