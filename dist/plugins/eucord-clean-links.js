// @description Automatically removes invasive tracking parameters (utm_*, fbclid, gclid, si, igsh, etc.) from outgoing links and adds a message action to clean incoming URLs.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions messages
"use strict";
(() => {
  const TRACKING_PARAMS = new Set([
    "fbclid", "gclid", "dclid", "gbraid", "wbraid", "msclkid", "yclid", "twclid",
    "igshid", "igsh", "si", "s", "t", "feature", "pp", "ref", "ref_src", "ref_url",
    "mc_cid", "mc_eid", "mkt_tok", "spm", "scm", "_hsenc", "_hsmi", "oly_anon_id",
    "oly_enc_id", "vero_id", "wickedid", "rb_clickid", "s_cid", "igshid",
  ]);
  const URL_RE = /https?:\/\/[^\s<>()[\]]+/gi;

  const cleanUrl = (raw) => {
    try {
      const m = /^(https?:\/\/[^?#]+)(\?[^#]*)?(#.*)?$/i.exec(raw);
      if (!m || !m[2]) return raw;
      const base = m[1];
      const hash = m[3] || "";
      const kept = m[2].slice(1).split("&").filter((pair) => {
        if (!pair) return false;
        const k = decodeURIComponent(pair.split("=")[0] || "").toLowerCase();
        return !k.startsWith("utm_") && !TRACKING_PARAMS.has(k);
      });
      return kept.length ? `${base}?${kept.join("&")}${hash}` : `${base}${hash}`;
    } catch { return raw; }
  };

  const cfg = phoenix.settings.define({
    autoCleanOutgoing: {
      type: "toggle",
      title: "Auto-Clean Outgoing Links",
      description: "Strips tracking query parameters from links you send automatically.",
      default: true,
    },
  });

  if (typeof phoenix.messages?.onBeforeSend === "function") {
    phoenix.messages.onBeforeSend((draft) => {
      try {
        if (!cfg.autoCleanOutgoing || !draft?.content || !draft.content.includes("?")) return;
        const cleaned = draft.content.replace(URL_RE, cleanUrl);
        if (cleaned !== draft.content) return { content: cleaned };
      } catch {}
    });
  }

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Copy Clean Links",
    visible: (ctx) => {
      try { return /\?/.test(String(ctx.message?.content ?? "")) && URL_RE.test(String(ctx.message?.content ?? "")); }
      catch { return false; }
    },
    onPress: (ctx) => {
      try {
        const urls = (String(ctx.message?.content ?? "").match(URL_RE) || []).map(cleanUrl);
        if (!urls.length) return;
        phoenix.ui.copy(urls.join("\n"));
        phoenix.ui.toast(`Copied ${urls.length} cleaned link(s).`);
      } catch {}
    },
  });
})();
