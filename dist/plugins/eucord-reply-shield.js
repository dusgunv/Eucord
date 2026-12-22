// @description Prevents accidental reply mention pings by setting replied_user=false on outgoing message replies when enabled.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord
"use strict";
(() => {
  const cfg = phoenix.settings.define({
    disableReplyPing: {
      type: "switch",
      title: "Disable Reply Pings Automatically",
      description: "Turns off mention ping on replies unless you disable this switch.",
      default: false,
    },
  });

  if (typeof phoenix.discord?.onRequest === "function") {
    phoenix.discord.onRequest({ method: "POST", pathPrefix: "/channels/", pathSuffix: "/messages" }, (req) => {
      try {
        if (!cfg.disableReplyPing || !req.body) return;
        const body = req.json();
        if (!body || !body.message_reference) return;
        const allowed = body.allowed_mentions && typeof body.allowed_mentions === "object" ? { ...body.allowed_mentions } : {};
        if (allowed.replied_user === false) return;
        allowed.replied_user = false;
        body.allowed_mentions = allowed;
        return { body };
      } catch {}
    });
  }
})();
