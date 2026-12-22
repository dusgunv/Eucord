// @description Local message bookmark vault and exact millisecond timestamp inspector with /vault search and quick quote copy.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
  const VAULT_KEY = "eucord_message_vault_v2";
  const DISCORD_EPOCH = 1420070400000n;

  const loadVault = () => {
    try { const v = phoenix.storage.get(VAULT_KEY); return Array.isArray(v) ? v : []; } catch { return []; }
  };
  const saveVault = (list) => { try { phoenix.storage.set(VAULT_KEY, list.slice(0, 120)); } catch {} };

  const exactTime = (id) => {
    try {
      const ms = Number((BigInt(id) >> 22n) + DISCORD_EPOCH);
      const d = new Date(ms);
      return `${d.toISOString().replace("T", " ").slice(0, 23)} UTC`;
    } catch { return "-"; }
  };

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Save to Vault",
    onPress: (ctx) => {
      try {
        const m = ctx.message;
        if (!m?.id) return;
        const entry = {
          id: String(m.id),
          channelId: String(m.channel_id || ctx.channelId || ""),
          author: m.author?.global_name || m.author?.username || "Unknown",
          content: String(m.content || (m.attachments?.length ? `[${m.attachments.length} attachment(s)]` : "[Empty]")).slice(0, 400),
          at: exactTime(m.id),
        };
        const next = [entry, ...loadVault().filter((x) => x.id !== entry.id)];
        saveVault(next);
        phoenix.ui.toast("Message saved to Eucord Vault.");
      } catch {}
    },
  });

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Exact Timestamp",
    onPress: async (ctx) => {
      try {
        const id = String(ctx.message?.id || "");
        const stamp = exactTime(id);
        const text = `Message ID: ${id}\nExact UTC: ${stamp}\nAuthor: ${ctx.message?.author?.username || "Unknown"}`;
        const pick = await phoenix.ui.showSheet({ title: "Exact Message Timestamp", text, options: ["Copy Timestamp", "Close"] });
        if (pick === 0) { phoenix.ui.copy(stamp); phoenix.ui.toast("Timestamp copied."); }
      } catch {}
    },
  });

  phoenix.commands?.register?.({
    name: "vault",
    description: "Browse or search your saved Eucord message bookmarks",
    options: [{ name: "query", type: "string", required: false, description: "Optional search keyword" }],
    execute: async (_args, ctx) => {
      try {
        const q = String(ctx.options?.query ?? "").trim().toLowerCase();
        const items = loadVault().filter((x) => !q || x.content.toLowerCase().includes(q) || x.author.toLowerCase().includes(q));
        const text = items.length
          ? items.slice(0, 25).map((x, i) => `${i + 1}. [${x.at}] ${x.author}:\n   ${x.content}`).join("\n\n")
          : "Your Eucord Vault is empty. Use 'Eucord: Save to Vault' on any message.";
        const pick = await phoenix.ui.showSheet({ title: `Eucord Vault (${items.length})`, text, options: ["Copy All", "Clear Vault", "Close"] });
        if (pick === 0 && items.length) { phoenix.ui.copy(text); phoenix.ui.toast("Vault copied."); }
        else if (pick === 1 && items.length) { saveVault([]); phoenix.ui.toast("Vault cleared."); }
      } catch {}
    },
  });
})();
