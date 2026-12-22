// @description Save, organize, and switch between custom Discord profile presets (display name, bio, pronouns) in one click.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions discord
"use strict";
(() => {
  const STORE_KEY = "eucord_profile_presets_v2";

  const loadPresets = () => {
    try {
      const list = phoenix.storage.get(STORE_KEY);
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  };
  const savePresets = (list) => {
    try { phoenix.storage.set(STORE_KEY, list.slice(0, 24)); } catch {}
  };

  const snapshotCurrent = async (label) => {
    try {
      const me = await phoenix.discord.me();
      if (!me?.id) { phoenix.ui.toast("Could not read current user."); return; }
      const profRes = await phoenix.discord.get(`/users/${me.id}/profile`);
      const prof = profRes.ok ? profRes.json() : {};
      const entry = {
        name: String(label || `Preset ${loadPresets().length + 1}`).trim().slice(0, 40),
        global_name: me.global_name ?? me.username ?? "",
        bio: prof?.user_profile?.bio ?? "",
        pronouns: prof?.user_profile?.pronouns ?? "",
        savedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
      };
      const next = [entry, ...loadPresets().filter((p) => p.name !== entry.name)];
      savePresets(next);
      phoenix.ui.toast(`Saved profile preset: ${entry.name}`);
    } catch (e) {
      phoenix.ui.toast(`Snapshot failed: ${e}`);
    }
  };

  const applyPreset = async (preset) => {
    try {
      const r1 = await phoenix.discord.patch("/users/@me", { global_name: preset.global_name || null });
      const r2 = await phoenix.discord.patch("/users/@me/profile", {
        bio: preset.bio ?? "",
        pronouns: preset.pronouns ?? "",
      });
      if (r1.ok || r2.ok) phoenix.ui.toast(`Applied preset: ${preset.name}`);
      else phoenix.ui.toast(`Discord returned HTTP ${r1.status}/${r2.status}.`);
    } catch (e) {
      phoenix.ui.toast(`Apply failed: ${e}`);
    }
  };

  const openManager = async () => {
    try {
      const list = loadPresets();
      const opts = ["+ Save Current Profile", ...list.map((p) => `Apply: ${p.name}`), "Close"];
      const idx = await phoenix.ui.choose({ title: "Eucord Profile Presets", options: opts });
      if (idx === 0) {
        await snapshotCurrent(`Snapshot ${new Date().toTimeString().slice(0, 5)}`);
      } else if (idx > 0 && idx <= list.length) {
        const picked = list[idx - 1];
        const act = await phoenix.ui.choose({
          title: picked.name,
          message: `Display Name: ${picked.global_name || "-"}\nPronouns: ${picked.pronouns || "-"}\nBio: ${picked.bio || "-"}`,
          options: ["Apply Preset", "Delete Preset", "Cancel"],
        });
        if (act === 0) await applyPreset(picked);
        else if (act === 1) {
          savePresets(list.filter((_, i) => i !== idx - 1));
          phoenix.ui.toast(`Deleted preset: ${picked.name}`);
        }
      }
    } catch {}
  };

  phoenix.settings.define({
    manage: {
      type: "button",
      title: "Open Profile Presets",
      description: "Snapshot your current profile or switch between saved presets.",
      onPress: () => { void openManager(); },
    },
  });

  phoenix.commands?.register?.({
    name: "eucord-preset",
    description: "Save or apply a Eucord profile preset",
    subcommands: [
      { name: "list", description: "Open the profile presets picker" },
      { name: "save", description: "Snapshot your current profile", options: [{ name: "name", type: "string", required: true, description: "Preset name" }] },
    ],
    execute: async (_args, ctx) => {
      if (ctx.subcommand?.[0] === "save") await snapshotCurrent(ctx.options?.name);
      else await openManager();
    },
  });
})();
