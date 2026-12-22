// @description Save links from any chat message into a personal Read Later queue viewable with /readlater.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_readlater_v2";
  const URL_RE = /https?:\/\/[^\s<>()]+/i;
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Save Link to Read Later",
    visible: (ctx) => URL_RE.test(String(ctx.message?.content ?? "")),
    onPress: (ctx) => {
      try {
        const m = URL_RE.exec(String(ctx.message?.content ?? ""));
        if (!m) return;
        const url = m[0];
        phoenix.storage.set(KEY, [{ url, at: new Date().toISOString().slice(0, 10) }, ...load().filter((x) => x.url !== url)].slice(0, 80));
        phoenix.ui.toast("Saved link to Read Later.");
      } catch {}
    },
  });
  phoenix.commands?.register?.({
    name: "readlater",
    description: "View your saved Read Later links",
    execute: async () => {
      const list = load();
      const text = list.length ? list.map((x, i) => `${i + 1}. [${x.at}] ${x.url}`).join("\n") : "Reading list is empty.";
      await phoenix.ui.showSheet({ title: `Read Later (${list.length})`, text, options: ["Close"] });
    },
  });
})();
