// @description Optionally rewrites X/Twitter, TikTok, Instagram, and Reddit links to clean video-embed mirrors before sending.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions messages
"use strict";
(() => {
const cfg = phoenix.settings.define({
    fixX: { type: "switch", title: "Fix X / Twitter Embeds (fxtwitter)", description: "Converts x.com / twitter.com links before sending.", default: false },
    fixTikTok: { type: "switch", title: "Fix TikTok Embeds (vxtiktok)", description: "Converts tiktok.com links before sending.", default: false },
    fixInstagram: { type: "switch", title: "Fix Instagram Embeds (ddinstagram)", description: "Converts instagram.com post/reel links before sending.", default: false },
  });
  phoenix.messages?.onBeforeSend?.((draft) => {
    try {
      let c = String(draft?.content || "");
      if (!c) return;
      const orig = c;
      if (cfg.fixX) c = c.replace(/https?:\/\/(?:www\.)?(?:twitter|x)\.com\//gi, "https://fxtwitter.com/");
      if (cfg.fixTikTok) c = c.replace(/https?:\/\/(?:www\.)?tiktok\.com\//gi, "https://vxtiktok.com/");
      if (cfg.fixInstagram) c = c.replace(/https?:\/\/(?:www\.)?instagram\.com\/(p|reel|reels)\//gi, "https://ddinstagram.com/$1/");
      if (c !== orig) return { content: c };
    } catch {}
  });
})();
