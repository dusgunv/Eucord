// @description Instant message translator right from the message menu: translate any chat message to Turkish, English, German, French, Spanish, or Japanese.
// @version 2.0.0
// @author Eucord
// @platform desktop
// @permissions http
"use strict";
(() => {
  const cfg = phoenix.settings.define({
    targetLang: {
      type: "select",
      title: "Default Target Language",
      description: "Language used when translating messages.",
      options: [
        { label: "Turkish (tr)", value: "tr" },
        { label: "English (en)", value: "en" },
        { label: "German (de)", value: "de" },
        { label: "Spanish (es)", value: "es" },
        { label: "French (fr)", value: "fr" },
        { label: "Japanese (ja)", value: "ja" },
      ],
      default: "tr",
    },
  });

  const translateText = async (text, tl) => {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text.slice(0, 1400))}`;
    const res = await phoenix.http.fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = res.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || "").join("") : "";
    const detected = String(data?.[2] || "auto");
    return { translated, detected };
  };

  phoenix.ui?.addMessageAction?.({
    label: "Eucord: Translate Message",
    visible: (ctx) => Boolean(String(ctx.message?.content ?? "").trim()),
    onPress: async (ctx) => {
      try {
        const raw = String(ctx.message?.content ?? "").trim();
        const tl = String(cfg.targetLang || "tr");
        const { translated, detected } = await translateText(raw, tl);
        const body = `Detected: ${detected.toUpperCase()} -> ${tl.toUpperCase()}\n\n${translated}\n\n--- Original ---\n${raw}`;
        const pick = await phoenix.ui.showSheet({ title: "Eucord Instant Translator", text: body, options: ["Copy Translation", "Close"] });
        if (pick === 0) { phoenix.ui.copy(translated); phoenix.ui.toast("Translation copied."); }
      } catch (e) {
        phoenix.ui.toast(`Translation failed: ${e}`);
      }
    },
  });

  phoenix.commands?.register?.({
    name: "tr",
    description: "Translate text quickly into your chosen language",
    options: [
      { name: "text", type: "string", required: true, description: "Text to translate" },
      { name: "to", type: "string", required: false, description: "Target ISO code (tr, en, de, es, fr, ja)" },
    ],
    execute: async (_args, ctx) => {
      try {
        const raw = String(ctx.options?.text ?? "").trim();
        const tl = String(ctx.options?.to || cfg.targetLang || "tr").slice(0, 8);
        const { translated, detected } = await translateText(raw, tl);
        const pick = await phoenix.ui.showSheet({ title: `Translate (${detected} -> ${tl})`, text: translated, options: ["Copy", "Close"] });
        if (pick === 0) { phoenix.ui.copy(translated); phoenix.ui.toast("Copied translation."); }
      } catch (e) {
        phoenix.ui.toast(`Translate error: ${e}`);
      }
    },
  });
})();
