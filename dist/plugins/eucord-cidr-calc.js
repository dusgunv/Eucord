// @description Quick IPv4 CIDR subnet calculator showing usable host count and netmask (/cidr).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.commands?.register?.({
    name: "cidr",
    description: "Inspect IPv4 CIDR prefix (e.g. 24 for /24)",
    options: [{ name: "prefix", type: "integer", required: true, minValue: 0, maxValue: 32 }],
    execute: async (_a, ctx) => {
      const p = Math.min(32, Math.max(0, Number(ctx.options?.prefix)));
      const mask = p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
      const maskStr = [24, 16, 8, 0].map((s) => (mask >>> s) & 255).join(".");
      const total = Math.pow(2, 32 - p);
      const usable = p >= 31 ? total : Math.max(0, total - 2);
      await phoenix.ui.showSheet({ title: `CIDR /${p}`, text: `Netmask: ${maskStr}\nTotal IPs: ${total.toLocaleString()}\nUsable Hosts: ${usable.toLocaleString()}`, monospace: true, options: ["Close"] });
    },
  });
})();
