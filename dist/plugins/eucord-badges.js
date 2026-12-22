// @description Displays shared Eucord badges and custom uploaded badges from Eucord Badge Studio natively on profiles and in the Badge Directory.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord http
"use strict";
(() => {
  const SERVER_URL = "https://eucord-badges.camexilekod.workers.dev/badges";
  const STUDIO_BADGES_URL = "http://127.0.0.1:4242/studio/badges";
  const CACHE_KEY = "eucord_badges_cache_v3";
  const HIDDEN_KEY = "eucord_badges_hidden_v2";
  const BADGE_ID_BASE = 1_500_000_000;
  const TTL_MS = 3 * 60 * 1000;

  let myId = null;
  let remoteUsers = {};
  let studioBadges = [];
  let hiddenMap = {};
  let lastFetch = 0;
  let inflight = null;

  const safe = (fn, fallback) => {
    try { return fn(); } catch (e) { phoenix.log?.warn?.(`[eucord-badges] ${e}`); return fallback; }
  };

  const toHexUtf8 = (str) => {
    const enc = encodeURIComponent(str);
    let out = "";
    for (let i = 0; i < enc.length; i += 1) {
      if (enc[i] === "%") { out += enc.slice(i + 1, i + 3).toLowerCase(); i += 2; }
      else { out += enc.charCodeAt(i).toString(16).padStart(2, "0"); }
    }
    return out;
  };

  const hashId = (text) => {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < text.length; i += 1) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return BADGE_ID_BASE + (h % 500_000_000);
  };

  const isValidBadgeUrl = (raw) => {
    const s = String(raw ?? "").trim();
    if (!s || s.length > 1024 || /[\s\x00-\x1f]/.test(s)) return false;
    return s.startsWith("https://") || /^http:\/\/127\.0\.0\.1:\d+\/studio\/badge-asset\/[a-zA-Z0-9._-]+$/.test(s);
  };

  const isSynth = (id) => {
    const n = Number(id);
    return Number.isInteger(n) && n >= BADGE_ID_BASE && n < 2_000_000_000;
  };

  const loadCache = () => safe(() => {
    const c = phoenix.storage.get(CACHE_KEY);
    if (c && typeof c === "object") {
      if (c.users && typeof c.users === "object") remoteUsers = c.users;
      if (Array.isArray(c.studio)) studioBadges = c.studio;
      lastFetch = Number(c.at) || 0;
    }
    const h = phoenix.storage.get(HIDDEN_KEY);
    if (h && typeof h === "object") hiddenMap = h;
  });
  loadCache();

  const saveCache = () => safe(() => {
    phoenix.storage.set(CACHE_KEY, { at: lastFetch, users: remoteUsers, studio: studioBadges });
  });

  const refreshMe = async () => {
    try {
      const me = await phoenix.discord.me();
      if (me?.id) myId = String(me.id);
    } catch {}
    return myId;
  };
  void refreshMe();

  phoenix.onAccountSwitch?.((id) => { myId = id ? String(id) : null; });

  const fetchAll = async (force = false) => {
    if (!force && Date.now() - lastFetch < TTL_MS && Object.keys(remoteUsers).length > 0) return true;
    if (inflight) return inflight;
    inflight = (async () => {
      let ok = false;
      try {
        const res = await phoenix.http.fetch(SERVER_URL);
        if (res.ok) {
          const data = res.json();
          if (data?.users && typeof data.users === "object") {
            remoteUsers = data.users;
            ok = true;
          }
        }
      } catch {}
      try {
        const localRes = await phoenix.http.fetch(STUDIO_BADGES_URL);
        if (localRes.ok) {
          const data = localRes.json();
          if (Array.isArray(data?.badges)) {
            studioBadges = data.badges.filter((b) => b && isValidBadgeUrl(b.url));
            ok = true;
          }
        }
      } catch {}
      if (ok) {
        lastFetch = Date.now();
        saveCache();
      }
      inflight = null;
      return ok;
    })();
    return inflight;
  };

  const badgesFor = (uid) => {
    const list = [];
    const seen = new Set();
    const push = (b) => {
      if (!b || !isValidBadgeUrl(b.url) || seen.has(b.url)) return;
      seen.add(b.url);
      list.push({
        name: String(b.name || "Eucord Badge").slice(0, 64),
        url: String(b.url).trim(),
        description: String(b.description || "Badge provided by Eucord.").slice(0, 200),
        rarity: Math.min(5, Math.max(1, Math.round(Number(b.rarity) || 4))),
        obtainedAt: String(b.obtainedAt || new Date().toISOString().slice(0, 10)),
      });
    };
    if (uid && uid === myId) {
      for (const b of studioBadges) push(b);
    }
    const remote = remoteUsers[uid];
    if (Array.isArray(remote)) {
      for (const b of remote) push(b);
    }
    return list;
  };

  const wrapIcon = (url) => `phx_u_${toHexUtf8(url)}`;
  const buildProfileBadge = (uid, b) => ({
    id: `eucord_${hashId(`${uid}:${b.url}`)}`,
    description: b.name,
    icon: wrapIcon(b.url),
    link: "https://github.com/dusgunv/Eucord",
  });

  const buildDirectoryBadge = (uid, b, hidden) => {
    const id = hashId(`${uid}:${b.url}`);
    const iconUrl = `https://cdn.discordapp.com/badge-icons/${wrapIcon(b.url)}.png`;
    return {
      badge_id: id,
      id,
      name: b.name,
      description: b.description,
      rarity: b.rarity,
      simple_icon_url: iconUrl,
      icon_url: iconUrl,
      obtained_at: b.obtainedAt,
      hidden: Boolean(hidden),
      acknowledged: true,
      eucord_notice: { markdown: b.description, url: "https://github.com/dusgunv/Eucord" },
    };
  };

  const parseRoute = (rawPath) => {
    const path = String(rawPath ?? "").split(/[?#]/)[0];
    let m = /^\/users\/(@me|\d{15,22})\/profile$/.exec(path);
    if (m) return { kind: "profile", isMe: m[1] === "@me", rawId: m[1] };
    m = /^\/users\/(@me|\d{15,22})\/badges$/.exec(path);
    if (m) return { kind: "badges", isMe: m[1] === "@me", rawId: m[1] };
    m = /^\/users\/(@me|\d{15,22})\/badges\/(\d+)$/.exec(path);
    if (m) return { kind: "badge", isMe: m[1] === "@me", rawId: m[1], badgeId: Number(m[2]) };
    m = /^\/users\/(@me|\d{15,22})\/badges\/(\d+)\/acknowledge$/.exec(path);
    if (m) return { kind: "ack", isMe: m[1] === "@me", rawId: m[1], badgeId: Number(m[2]) };
    return null;
  };

  const cfg = phoenix.settings.define({
    refresh: {
      type: "button",
      title: "Sync Badges Now",
      description: "Fetch the latest shared badges and your local Badge Studio uploads.",
      onPress: async () => {
        const ok = await fetchAll(true);
        phoenix.ui.toast(ok ? "Eucord badges synced." : "Could not reach badge server.");
      },
    },
    showLocal: {
      type: "switch",
      title: "Show Local Studio Badges",
      description: "Display badges uploaded in Eucord Badge Studio on your own profile.",
      default: true,
    },
  });

  if (typeof phoenix.discord?.onRequest === "function") {
    phoenix.discord.onRequest({ method: "POST", pathPrefix: "/users/", pathSuffix: "/acknowledge" }, (req) => safe(() => {
      const r = parseRoute(req.path);
      if (r?.kind === "ack" && isSynth(r.badgeId)) return { response: { status: 204 } };
    }));
    phoenix.discord.onRequest({ method: "GET", pathPrefix: "/users/", pathIncludes: "/badges/" }, (req) => safe(() => {
      const r = parseRoute(req.path);
      if (r?.kind !== "badge" || !isSynth(r.badgeId)) return;
      const uid = r.isMe ? myId : r.rawId;
      if (!uid) return;
      const found = badgesFor(uid).find((b) => hashId(`${uid}:${b.url}`) === r.badgeId);
      if (!found) return;
      const hidden = Array.isArray(hiddenMap[uid]) && hiddenMap[uid].includes(r.badgeId);
      return { response: { status: 200, body: buildDirectoryBadge(uid, found, hidden) } };
    }));
  }

  const onProfileOrBadges = (res) => safe(() => {
    const r = parseRoute(res.path);
    if (!r || r.kind === "ack") return;
    if (r.kind === "profile") {
      if (res.status < 200 || res.status >= 300) return;
      const data = res.json();
      if (!data || typeof data !== "object") return;
      if (r.isMe && !myId && data.user?.id) myId = String(data.user.id);
      const apply = (uid) => {
        const list = (uid ? badgesFor(uid) : []).filter((b) => cfg.showLocal || !b.url.startsWith("http://127.0.0.1:"));
        if (!list.length) return undefined;
        const injected = list.map((b) => buildProfileBadge(uid, b));
        const ids = new Set(injected.map((x) => x.id));
        const existing = Array.isArray(data.badges) ? data.badges.filter((x) => !ids.has(String(x?.id ?? ""))) : [];
        data.badges = [...injected, ...existing];
        return { body: data };
      };
      const uid = r.isMe ? myId : r.rawId;
      if (uid && Date.now() - lastFetch < TTL_MS) return apply(uid);
      return (async () => {
        await fetchAll(false);
        const resolved = r.isMe ? await refreshMe() : r.rawId;
        return apply(resolved);
      })();
    }
    if (r.kind === "badges") {
      const missing = res.status === 404;
      if (!missing && (res.status < 200 || res.status >= 300)) return;
      const data = missing ? {} : (res.json() ?? {});
      if (!data || typeof data !== "object") return;
      const apply = (uid) => {
        const list = (uid ? badgesFor(uid) : []).filter((b) => cfg.showLocal || !b.url.startsWith("http://127.0.0.1:"));
        if (!list.length) return undefined;
        const injected = list.map((b) => buildDirectoryBadge(uid, b, false));
        const ids = new Set(injected.map((x) => Number(x.badge_id)));
        const existing = Array.isArray(data.badges) ? data.badges.filter((x) => !ids.has(Number(x?.badge_id ?? x?.id))) : [];
        data.badges = [...injected, ...existing];
        return { status: missing ? 200 : res.status, body: data };
      };
      const uid = r.isMe ? myId : r.rawId;
      if (uid && Date.now() - lastFetch < TTL_MS) return apply(uid);
      return (async () => {
        await fetchAll(false);
        const resolved = r.isMe ? await refreshMe() : r.rawId;
        return apply(resolved);
      })();
    }
  });

  if (typeof phoenix.discord?.onResponse === "function") {
    phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/", pathIncludes: "/profile" }, onProfileOrBadges);
    phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/", pathIncludes: "/badges" }, onProfileOrBadges);
  }

  phoenix.commands?.register?.({
    name: "eucord-badges",
    description: "Sync Eucord badges or view your active custom badges",
    execute: async (_args, ctx) => {
      await fetchAll(true);
      const uid = myId || ctx.currentUserId;
      const list = uid ? badgesFor(uid) : [];
      const text = list.length
        ? list.map((b, i) => `${i + 1}. ${b.name} â€” ${b.description}`).join("\n")
        : "No badges assigned yet. Open Settings -> Eucord -> Themes -> Badge Studio to upload your own!";
      await phoenix.ui.showSheet({ title: `Eucord Badges (${list.length})`, text, options: ["Close"] });
    },
  });
})();
