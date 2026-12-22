// @description Displays shared Eucord badges and custom uploaded badges from Eucord Badge Studio natively on profiles and in the Badge Directory.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord http
"use strict";
(() => {
  const SERVER_URL = "https://eucord-badges.camexilekod.workers.dev/badges";
  const STUDIO_PORTS = [4242, 4243, 4244];
  const CACHE_KEY = "eucord_badges_cache_v4";
  const HIDDEN_KEY = "eucord_badges_hidden_v2";
  const BADGE_ID_BASE = 1_500_000_000;
  const REMOTE_TTL_MS = 3 * 60 * 1000;
  const LOCAL_TTL_MS = 1500;

  let myId = null;
  let remoteUsers = {};
  let studioBadges = [];
  let hiddenMap = {};
  let lastRemoteFetch = 0;
  let lastLocalFetch = 0;
  let inflightRemote = null;
  let inflightLocal = null;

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

  const cfg = phoenix.settings.define({
    refresh: {
      type: "button",
      title: "Sync Badges Now",
      description: "Fetch the latest shared badges and your local Badge Studio uploads.",
      onPress: async () => {
        const ok = await fetchAll(true);
        phoenix.ui.toast(ok ? `Eucord badges synced (${studioBadges.length} Studio badge(s)).` : "Could not reach badge server.");
      },
    },
    showLocal: {
      type: "switch",
      title: "Show Local Studio Badges",
      description: "Display badges created in Eucord Badge Studio on your own profile.",
      default: true,
    },
  });

  const loadCache = () => safe(() => {
    const c = phoenix.storage.get(CACHE_KEY);
    if (c && typeof c === "object") {
      if (c.users && typeof c.users === "object") remoteUsers = c.users;
      if (Array.isArray(c.studio)) studioBadges = c.studio;
      lastRemoteFetch = Number(c.at) || 0;
    }
    const h = phoenix.storage.get(HIDDEN_KEY);
    if (h && typeof h === "object") hiddenMap = h;
  });
  loadCache();

  const saveCache = () => safe(() => {
    phoenix.storage.set(CACHE_KEY, { at: lastRemoteFetch, users: remoteUsers, studio: studioBadges });
  });

  const currentUserIdSync = () => {
    if (myId) return myId;
    try {
      const uid = phoenix.here?.()?.userId;
      if (uid) { myId = String(uid); return myId; }
    } catch {}
    return null;
  };

  const refreshMe = async () => {
    const syncId = currentUserIdSync();
    if (syncId) return syncId;
    try {
      const me = await phoenix.discord.me();
      if (me?.id) { myId = String(me.id); return myId; }
    } catch {}
    try {
      const res = await phoenix.discord.get("/users/@me");
      const data = typeof res?.json === "function" ? res.json() : res;
      if (data?.id) myId = String(data.id);
    } catch {}
    return myId;
  };
  void refreshMe();

  phoenix.onAccountSwitch?.((id) => { myId = id ? String(id) : null; });
  phoenix.gateway?.onDispatch?.((event, data) => {
    if (event === "READY" && data?.user?.id) myId = String(data.user.id);
  });

  const fetchLocalStudio = async (force = false) => {
    if (!force && Date.now() - lastLocalFetch < LOCAL_TTL_MS) return true;
    if (inflightLocal) return inflightLocal;
    inflightLocal = (async () => {
      let ok = false;
      for (const port of STUDIO_PORTS) {
        try {
          const res = await phoenix.fetch(`http://127.0.0.1:${port}/studio/badges`);
          if (res?.ok) {
            const data = res.json();
            if (Array.isArray(data?.badges)) {
              studioBadges = data.badges.filter((b) => b && isValidBadgeUrl(b.url));
              lastLocalFetch = Date.now();
              saveCache();
              ok = true;
              break;
            }
          }
        } catch {}
      }
      inflightLocal = null;
      return ok;
    })();
    return inflightLocal;
  };

  const fetchRemote = async (force = false) => {
    if (!force && Date.now() - lastRemoteFetch < REMOTE_TTL_MS) return true;
    if (inflightRemote) return inflightRemote;
    inflightRemote = (async () => {
      let ok = false;
      try {
        const res = await phoenix.fetch(SERVER_URL);
        if (res?.ok) {
          const data = res.json();
          if (data?.users && typeof data.users === "object") {
            remoteUsers = data.users;
            lastRemoteFetch = Date.now();
            saveCache();
            ok = true;
          }
        }
      } catch {}
      inflightRemote = null;
      return ok;
    })();
    return inflightRemote;
  };

  const fetchAll = async (force = false) => {
    const [a, b] = await Promise.all([fetchLocalStudio(force), fetchRemote(force)]);
    return a || b;
  };

  // Warm cache right after startup so the very first profile click already has Studio badges.
  void fetchAll(true);

  const badgesFor = (uid, selfId) => {
    const list = [];
    const seen = new Set();
    const push = (b, isLocal) => {
      if (!b || !isValidBadgeUrl(b.url) || seen.has(b.url)) return;
      if (isLocal && !cfg.showLocal) return;
      seen.add(b.url);
      list.push({
        name: String(b.name || "Eucord Badge").slice(0, 64),
        url: String(b.url).trim(),
        description: String(b.description || "Badge provided by Eucord.").slice(0, 200),
        rarity: Math.min(5, Math.max(1, Math.round(Number(b.rarity) || 4))),
        obtainedAt: String(b.obtainedAt || new Date().toISOString().slice(0, 10)),
      });
    };
    const me = selfId || currentUserIdSync();
    if (uid && me && uid === me) {
      for (const b of studioBadges) push(b, true);
    }
    const remote = uid ? remoteUsers[uid] : null;
    if (Array.isArray(remote)) {
      for (const b of remote) push(b, false);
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

  if (typeof phoenix.discord?.onRequest === "function") {
    phoenix.discord.onRequest({ method: "POST", pathPrefix: "/users/", pathSuffix: "/acknowledge" }, (req) => safe(() => {
      const r = parseRoute(req.path);
      if (r?.kind === "ack" && isSynth(r.badgeId)) return { response: { status: 204 } };
    }));
    phoenix.discord.onRequest({ method: "GET", pathPrefix: "/users/", pathIncludes: "/badges/" }, (req) => safe(() => {
      const r = parseRoute(req.path);
      if (r?.kind !== "badge" || !isSynth(r.badgeId)) return;
      const selfId = currentUserIdSync();
      const uid = r.isMe ? selfId : r.rawId;
      if (!uid) return;
      const found = badgesFor(uid, selfId).find((b) => hashId(`${uid}:${b.url}`) === r.badgeId);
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
      if (r.isMe && data.user?.id) myId = String(data.user.id);
      const apply = (uid, selfId) => {
        const list = uid ? badgesFor(uid, selfId) : [];
        if (!list.length) return undefined;
        const injected = list.map((b) => buildProfileBadge(uid, b));
        const ids = new Set(injected.map((x) => x.id));
        const existing = Array.isArray(data.badges) ? data.badges.filter((x) => !ids.has(String(x?.id ?? ""))) : [];
        data.badges = [...injected, ...existing];
        return { body: data };
      };
      const syncSelf = currentUserIdSync();
      const uid = r.isMe ? syncSelf : r.rawId;
      if (uid && syncSelf && Date.now() - lastLocalFetch < LOCAL_TTL_MS && Date.now() - lastRemoteFetch < REMOTE_TTL_MS) {
        return apply(uid, syncSelf);
      }
      return (async () => {
        const [fetchedSelf] = await Promise.all([refreshMe(), fetchAll(false)]);
        const selfId = fetchedSelf || (r.isMe && data.user?.id ? String(data.user.id) : null);
        if (selfId) myId = selfId;
        const resolved = r.isMe ? (selfId || (data.user?.id ? String(data.user.id) : null)) : r.rawId;
        return apply(resolved, selfId);
      })();
    }
    if (r.kind === "badges") {
      const missing = res.status === 404;
      if (!missing && (res.status < 200 || res.status >= 300)) return;
      const data = missing ? {} : (res.json() ?? {});
      if (!data || typeof data !== "object") return;
      const apply = (uid, selfId) => {
        const list = uid ? badgesFor(uid, selfId) : [];
        if (!list.length) return undefined;
        const injected = list.map((b) => buildDirectoryBadge(uid, b, false));
        const ids = new Set(injected.map((x) => Number(x.badge_id)));
        const existing = Array.isArray(data.badges) ? data.badges.filter((x) => !ids.has(Number(x?.badge_id ?? x?.id))) : [];
        data.badges = [...injected, ...existing];
        return { status: missing ? 200 : res.status, body: data };
      };
      const syncSelf = currentUserIdSync();
      const uid = r.isMe ? syncSelf : r.rawId;
      if (uid && syncSelf && Date.now() - lastLocalFetch < LOCAL_TTL_MS && Date.now() - lastRemoteFetch < REMOTE_TTL_MS) {
        return apply(uid, syncSelf);
      }
      return (async () => {
        const [selfId] = await Promise.all([refreshMe(), fetchAll(false)]);
        const resolved = r.isMe ? selfId : r.rawId;
        return apply(resolved, selfId);
      })();
    }
  });

  if (typeof phoenix.discord?.onResponse === "function") {
    phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/@me" }, (res) => safe(() => {
      if (res.status >= 200 && res.status < 300) {
        const d = res.json();
        if (d?.id) myId = String(d.id);
        else if (d?.user?.id) myId = String(d.user.id);
      }
    }));
    phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/", pathIncludes: "/profile" }, onProfileOrBadges);
    phoenix.discord.onResponse({ method: "GET", pathPrefix: "/users/", pathIncludes: "/badges" }, onProfileOrBadges);
  }

  phoenix.commands?.register?.({
    name: "eucord-badges",
    description: "Sync Eucord badges or view your active custom badges",
    execute: async (_args, ctx) => {
      const [selfId] = await Promise.all([refreshMe(), fetchAll(true)]);
      const uid = selfId || ctx.currentUserId;
      const list = uid ? badgesFor(uid, selfId) : [];
      const text = list.length
        ? list.map((b, i) => `${i + 1}. ${b.name} — ${b.description}`).join("\n")
        : "No badges assigned yet. Open Settings -> Eucord -> Themes -> Badge Studio to upload your own!";
      await phoenix.ui.showSheet({ title: `Eucord Badges (${list.length})`, text, options: ["Close"] });
    },
  });
})();
