// @description Locally records display name and server nickname changes observed in chat, viewable via /nicklog.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
const KEY = "eucord_nicklog_v2";
  const seen = new Map();
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  const record = (uid, oldName, newName) => {
    try {
      const next = [{ at: new Date().toISOString().slice(0, 16).replace("T", " "), uid, oldName, newName }, ...load()].slice(0, 80);
      phoenix.storage.set(KEY, next);
    } catch {}
  };
  phoenix.gateway?.on?.("GUILD_MEMBER_UPDATE", (d) => {
    try {
      const uid = d?.user?.id ? String(d.user.id) : null;
      if (!uid) return;
      const cur = d.nick || d.user?.global_name || d.user?.username || "";
      if (!cur) return;
      const prev = seen.get(uid);
      seen.set(uid, cur);
      if (prev && prev !== cur) record(uid, prev, cur);
    } catch {}
  });
  phoenix.commands?.register?.({
    name: "nicklog",
    description: "Inspect recently observed nickname changes",
    execute: async () => {
      const list = load();
      const text = list.length ? list.map((x) => `[${x.at}] ${x.oldName} -> ${x.newName} (${x.uid})`).join("\n") : "No nickname changes recorded yet.";
      await phoenix.ui.showSheet({ title: `Nickname History (${list.length})`, text, options: ["Close"] });
    },
  });
  phoenix.onUnload?.(() => seen.clear());
})();
