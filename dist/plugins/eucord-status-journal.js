// @description Local session & relationship journal: logs friend changes, server joins/leaves, and lets you inspect events with /journal.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway
"use strict";
(() => {
  const LOG_KEY = "eucord_status_journal_v2";
  const MAX_ENTRIES = 80;

  const loadLog = () => {
    try { const l = phoenix.storage.get(LOG_KEY); return Array.isArray(l) ? l : []; } catch { return []; }
  };
  const appendLog = (kind, summary) => {
    try {
      const next = [{ at: new Date().toISOString().slice(0, 19).replace("T", " "), kind, summary }, ...loadLog()].slice(0, MAX_ENTRIES);
      phoenix.storage.set(LOG_KEY, next);
    } catch {}
  };

  const cfg = phoenix.settings.define({
    notifyChanges: {
      type: "switch",
      title: "Notify Relationship & Server Changes",
      description: "Show a compact toast when a friend is removed or a server changes.",
      default: true,
    },
  });

  phoenix.gateway?.on?.("RELATIONSHIP_REMOVE", (d) => {
    try {
      const id = d?.id ? String(d.id) : "unknown";
      const msg = `Relationship removed (User ID: ${id})`;
      appendLog("Friend", msg);
      if (cfg.notifyChanges) phoenix.ui.toast(`Eucord Journal: ${msg}`);
    } catch {}
  });

  phoenix.gateway?.on?.("GUILD_DELETE", (d) => {
    try {
      if (d?.unavailable) return;
      const id = d?.id ? String(d.id) : "unknown";
      const msg = `Left or removed from server (Guild ID: ${id})`;
      appendLog("Server", msg);
      if (cfg.notifyChanges) phoenix.ui.toast(`Eucord Journal: ${msg}`);
    } catch {}
  });

  phoenix.commands?.register?.({
    name: "journal",
    description: "Inspect your local Eucord session & relationship journal",
    execute: async () => {
      try {
        const list = loadLog();
        const text = list.length
          ? list.slice(0, 35).map((e) => `[${e.at}] (${e.kind}) ${e.summary}`).join("\n")
          : "No events recorded yet. Friend removals and server changes appear here automatically.";
        const pick = await phoenix.ui.showSheet({ title: `Eucord Journal (${list.length})`, text, options: ["Copy Log", "Clear Log", "Close"] });
        if (pick === 0 && list.length) { phoenix.ui.copy(text); phoenix.ui.toast("Journal copied."); }
        else if (pick === 1 && list.length) { phoenix.storage.set(LOG_KEY, []); phoenix.ui.toast("Journal cleared."); }
      } catch {}
    },
  });
})();
