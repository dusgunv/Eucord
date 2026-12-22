// @description Watchlist notifications when chosen friends come online or launch a new game/activity.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
  const WATCH_KEY = "eucord_friend_pulse_watch_v2";
  const lastStatus = new Map();
  const lastGame = new Map();

  const loadWatch = () => {
    try {
      const list = phoenix.storage.get(WATCH_KEY);
      return new Set(Array.isArray(list) ? list.map(String) : []);
    } catch { return new Set(); }
  };
  let watched = loadWatch();
  const saveWatch = () => { try { phoenix.storage.set(WATCH_KEY, [...watched].slice(0, 64)); } catch {} };

  const cfg = phoenix.settings.define({
    alertOnline: { type: "toggle", title: "Notify When Online", description: "Show a notification when a watched friend comes online.", default: true },
    alertGame: { type: "toggle", title: "Notify Game Changes", description: "Show a notification when a watched friend starts playing a game.", default: true },
  });

  phoenix.gateway?.on?.("PRESENCE_UPDATE", (d) => {
    try {
      const uid = d?.user?.id ? String(d.user.id) : null;
      if (!uid || !watched.has(uid)) return;
      const status = String(d.status || "offline");
      const prevStatus = lastStatus.get(uid);
      lastStatus.set(uid, status);
      const name = d.user?.global_name || d.user?.username || uid;
      if (cfg.alertOnline && prevStatus === "offline" && status !== "offline") {
        phoenix.ui.notify?.({ title: "Eucord Friend Pulse", body: `${name} is now ${status}.`, accent: 0xff52c987 });
      }
      const playing = Array.isArray(d.activities) ? d.activities.find((a) => a?.type === 0 && a.name)?.name || "" : "";
      const prevGame = lastGame.get(uid) || "";
      lastGame.set(uid, playing);
      if (cfg.alertGame && playing && playing !== prevGame) {
        phoenix.ui.notify?.({ title: "Eucord Friend Pulse", body: `${name} started playing ${playing}.`, accent: 0xffe4c26b });
      }
    } catch {}
  });

  phoenix.ui?.addMenuAction?.({
    target: "user",
    label: "Eucord: Toggle Friend Pulse",
    onPress: (ctx) => {
      try {
        const uid = String(ctx.id);
        if (watched.has(uid)) { watched.delete(uid); phoenix.ui.toast("Removed from Friend Pulse watchlist."); }
        else { watched.add(uid); phoenix.ui.toast("Added to Friend Pulse watchlist."); }
        saveWatch();
      } catch {}
    },
  });

  phoenix.commands?.register?.({
    name: "eucord-pulse",
    description: "Show your Friend Pulse watchlist",
    execute: async () => {
      const ids = [...watched];
      const text = ids.length ? ids.map((id, i) => `${i + 1}. User ID: ${id}`).join("\n") : "Watchlist is empty. Right-click any user -> Eucord: Toggle Friend Pulse.";
      await phoenix.ui.showSheet({ title: `Friend Pulse (${ids.length})`, text, options: ["Close"] });
    },
  });

  phoenix.onUnload?.(() => { lastStatus.clear(); lastGame.clear(); });
})();
