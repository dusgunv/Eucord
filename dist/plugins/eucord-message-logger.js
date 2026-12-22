// @description Records deleted and edited chat messages locally in memory/storage so you can inspect recent history with /msglog.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions gateway discord
"use strict";
(() => {
  const MAX_CACHE = 400;
  const MAX_LOG = 120;
  const LOG_KEY = "eucord_msglog_entries_v1";

  const seen = new Map();
  let entries = [];

  try {
    const saved = phoenix.storage.get(LOG_KEY);
    if (Array.isArray(saved)) entries = saved.slice(0, MAX_LOG);
  } catch {}

  const cfg = phoenix.settings.define({
    logDeletes: {
      type: "switch",
      title: "Log Deleted Messages",
      description: "Save a local snapshot when a cached message is deleted.",
      default: true,
    },
    logEdits: {
      type: "switch",
      title: "Log Edited Messages",
      description: "Save previous text when a cached message is edited.",
      default: true,
    },
    toastOnDelete: {
      type: "switch",
      title: "Toast on Delete",
      description: "Show a subtle toast when a message in your active channel is deleted.",
      default: false,
    },
  });

  const saveEntries = () => {
    try { phoenix.storage.set(LOG_KEY, entries.slice(0, MAX_LOG)); } catch {}
  };

  const remember = (msg) => {
    if (!msg || !msg.id) return;
    const id = String(msg.id);
    const author = msg.author
      ? String(msg.author.global_name || msg.author.username || msg.author.id || "Unknown")
      : "Unknown";
    seen.set(id, {
      id,
      channelId: String(msg.channel_id || ""),
      author,
      content: String(msg.content || ""),
      at: Date.now(),
    });
    if (seen.size > MAX_CACHE) {
      const oldest = seen.keys().next().value;
      if (oldest) seen.delete(oldest);
    }
  };

  const pushEntry = (entry) => {
    entries.unshift(entry);
    if (entries.length > MAX_LOG) entries.length = MAX_LOG;
    saveEntries();
  };

  if (typeof phoenix.gateway?.onDispatch === "function") {
    phoenix.gateway.onDispatch((event, data) => {
      try {
        if (!data || typeof data !== "object") return;
        if (event === "MESSAGE_CREATE") {
          remember(data);
        } else if (event === "MESSAGE_UPDATE" && cfg.logEdits) {
          const id = String(data.id || "");
          if (!id || typeof data.content !== "string") return;
          const prev = seen.get(id);
          if (prev && prev.content && prev.content !== data.content) {
            pushEntry({
              kind: "edit",
              id,
              channelId: prev.channelId || String(data.channel_id || ""),
              author: prev.author,
              before: prev.content.slice(0, 300),
              after: data.content.slice(0, 300),
              ts: new Date().toISOString(),
            });
          }
          remember({
            id,
            channel_id: data.channel_id || prev?.channelId,
            author: data.author || { username: prev?.author || "Unknown" },
            content: data.content,
          });
        } else if (event === "MESSAGE_DELETE" && cfg.logDeletes) {
          const id = String(data.id || "");
          const prev = seen.get(id);
          if (prev && prev.content) {
            pushEntry({
              kind: "delete",
              id,
              channelId: prev.channelId || String(data.channel_id || ""),
              author: prev.author,
              before: prev.content.slice(0, 300),
              ts: new Date().toISOString(),
            });
            if (cfg.toastOnDelete) {
              phoenix.ui?.toast?.(`Deleted message by ${prev.author}: ${prev.content.slice(0, 60)}`);
            }
          }
        }
      } catch {}
    });
  }

  phoenix.commands?.register?.({
    name: "msglog",
    description: "Inspect locally logged deleted & edited messages (optional: clear)",
    options: [
      {
        name: "action",
        description: "show or clear",
        type: "string",
        required: false,
      },
    ],
    execute: async (args) => {
      const act = String(args?.action || "show").trim().toLowerCase();
      if (act === "clear") {
        entries = [];
        saveEntries();
        phoenix.ui?.toast?.("Eucord Message Logger history cleared.");
        return;
      }
      const text = entries.length
        ? entries.slice(0, 25).map((e, i) => {
            const tag = e.kind === "delete" ? "[DEL]" : "[EDIT]";
            const body = e.kind === "edit" ? `"${e.before}" -> "${e.after}"` : `"${e.before}"`;
            return `${i + 1}. ${tag} ${e.author}: ${body}`;
          }).join("\n")
        : "No deleted or edited messages recorded yet in this session.";
      await phoenix.ui.showSheet({
        title: `Eucord Message Logger (${entries.length})`,
        text,
        options: ["Close"],
      });
    },
  });
})();
