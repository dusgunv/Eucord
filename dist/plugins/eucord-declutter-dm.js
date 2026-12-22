// @description Hides Nitro, Shop, and Quests promotional rows from the DM sidebar for a cleaner navigation rail.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const removers = [];
  const cfg = phoenix.settings.define({
    hideNitro: { type: "toggle", title: "Hide Nitro Row", description: "Hides the Nitro tab in DMs.", default: true },
    hideShop: { type: "toggle", title: "Hide Shop Row", description: "Hides the Shop tab in DMs.", default: true },
    hideQuests: { type: "toggle", title: "Hide Quests Row", description: "Hides the Quests tab in DMs.", default: true },
  });
  const apply = () => {
    try {
      while (removers.length) { try { removers.pop()(); } catch {} }
      if (typeof phoenix.ui?.hide !== "function") return;
      if (cfg.hideNitro) removers.push(phoenix.ui.hide("dm.nitro"));
      if (cfg.hideShop) removers.push(phoenix.ui.hide("dm.shop"));
      if (cfg.hideQuests) removers.push(phoenix.ui.hide("dm.quests"));
    } catch {}
  };
  apply();
  phoenix.onUnload?.(() => { while (removers.length) { try { removers.pop()(); } catch {} } });
})();
