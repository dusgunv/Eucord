// @description Quick offline reference for HTTP status codes (e.g. /http 429, /http 418).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const CODES = {
    200: "OK — Request succeeded.",
    201: "Created — Resource created.",
    204: "No Content — Succeeded with empty body.",
    301: "Moved Permanently — Resource moved permanently.",
    302: "Found — Temporary redirect.",
    304: "Not Modified — Cached version is still fresh.",
    400: "Bad Request — Malformed syntax or invalid parameters.",
    401: "Unauthorized — Authentication required.",
    403: "Forbidden — Authenticated, but permission denied.",
    404: "Not Found — Resource does not exist.",
    405: "Method Not Allowed — HTTP verb not supported here.",
    409: "Conflict — Resource state conflict.",
    413: "Payload Too Large — Body exceeds server limit.",
    418: "I'm a Teapot — Classic RFC 2324 easter egg.",
    429: "Too Many Requests — Rate limit exceeded.",
    500: "Internal Server Error — Unhandled server fault.",
    502: "Bad Gateway — Invalid upstream response.",
    503: "Service Unavailable — Server overloaded or down.",
    504: "Gateway Timeout — Upstream timed out.",
  };
  phoenix.commands?.register?.({
    name: "http",
    description: "Look up an HTTP status code",
    options: [{ name: "code", type: "integer", required: true, minValue: 100, maxValue: 599 }],
    execute: (_a, ctx) => {
      const code = Number(ctx.options?.code);
      phoenix.ui.toast(`HTTP ${code}: ${CODES[code] || "Standard HTTP status code."}`);
    },
  });
})();
