// @description Shows exact Discord account creation date, age in days, and next Discord birthday countdown on profiles.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const EPOCH = 1420070400000n;
  const info = (id) => {
    try {
      const ms = Number((BigInt(id) >> 22n) + EPOCH);
      const created = new Date(ms);
      const now = new Date();
      const days = Math.max(0, Math.floor((now.getTime() - ms) / 86_400_000));
      const next = new Date(Date.UTC(now.getUTCFullYear(), created.getUTCMonth(), created.getUTCDate()));
      if (next.getTime() < now.getTime()) next.setUTCFullYear(next.getUTCFullYear() + 1);
      const toBday = Math.ceil((next.getTime() - now.getTime()) / 86_400_000);
      return `Joined ${created.toISOString().slice(0, 10)} · ${days.toLocaleString()} days old · Next anniversary in ${toBday}d`;
    } catch { return null; }
  };
  phoenix.ui?.addProfileSection?.({
    title: "Account Age",
    priority: 32,
    render: ({ userId }) => {
      const text = info(userId);
      return text ? { text } : null;
    },
  });
})();
