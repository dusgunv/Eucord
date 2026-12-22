// @description Look up any message text directly on DuckDuckGo, Google, Brave, GitHub, Wikipedia, or Kagi from the message menu.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions http
"use strict";
(() => {
  const ENGINES = {
    ddg: { label: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
    google: { label: "Google", url: "https://www.google.com/search?q=" },
    brave: { label: "Brave Search", url: "https://search.brave.com/search?q=" },
    github: { label: "GitHub", url: "https://github.com/search?q=" },
    wiki: { label: "Wikipedia", url: "https://en.wikipedia.org/w/index.php?search=" },
    kagi: { label: "Kagi", url: "https://kagi.com/search?q=" },
  };

  const cfg = phoenix.settings.define({
    engine: {
      type: "select",
      title: "Default Search Engine",
      description: "Engine used by 'Eucord: Web Lookup'.",
      options: Object.entries(ENGINES).map(([value, e]) => ({ label: e.label, value })),
      default: "ddg",
    },
  });

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Web Lookup",
    visible: (ctx) => Boolean(String(ctx.message?.content ?? "").trim()),
    onPress: (ctx) => {
      try {
        const q = String(ctx.message?.content ?? "").trim().slice(0, 240);
        const eng = ENGINES[cfg.engine] || ENGINES.ddg;
        phoenix.ui.openUrl?.(eng.url + encodeURIComponent(q));
      } catch {}
    },
  });
})();
