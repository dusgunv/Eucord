// @description Privacy & spoiler helper: /redact automatically masks emails, IPv4 addresses, and phone numbers or wraps messages in spoilers before sending.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const maskSensitive = (text) =>
    String(text || "")
      .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, "||[redacted-email]||")
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "||[redacted-ip]||")
      .replace(/\b(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?)\d{3}[\s-]?\d{4}\b/g, "||[redacted-phone]||");

  phoenix.commands?.register?.({
    name: "redact",
    description: "Send text with emails, IPs, and phone numbers masked or fully spoilered",
    options: [
      { name: "text", type: "string", required: true, description: "Message text" },
      { name: "spoiler_all", type: "boolean", required: false, description: "Wrap the entire text in ||spoiler|| tags" },
    ],
    execute: (_args, ctx) => {
      try {
        const raw = String(ctx.options?.text ?? "").trim();
        if (!raw) return;
        const out = ctx.options?.spoiler_all ? `||${raw.replace(/\|\|/g, "")}||` : maskSensitive(raw);
        return { content: out };
      } catch {}
    },
  });
})();
