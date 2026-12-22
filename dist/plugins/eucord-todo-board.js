// @description Built-in personal task & checklist manager right inside Discord via /todo.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const KEY = "eucord_todos_v2";
  const load = () => { try { const a = phoenix.storage.get(KEY); return Array.isArray(a) ? a : []; } catch { return []; } };
  const save = (a) => { try { phoenix.storage.set(KEY, a.slice(0, 60)); } catch {} };
  phoenix.commands?.register?.({
    name: "todo",
    description: "Manage your personal Eucord to-do list",
    subcommands: [
      { name: "add", description: "Add a task", options: [{ name: "task", type: "string", required: true }] },
      { name: "done", description: "Mark task # done", options: [{ name: "number", type: "integer", required: true, minValue: 1 }] },
      { name: "list", description: "View your to-do list" },
      { name: "clear", description: "Clear completed tasks" },
    ],
    execute: async (_a, ctx) => {
      const sub = ctx.subcommand?.[0] || "list";
      const list = load();
      if (sub === "add") { list.push({ text: String(ctx.options?.task || "").trim().slice(0, 160), done: false }); save(list); phoenix.ui.toast("Task added."); return; }
      if (sub === "done") {
        const idx = Number(ctx.options?.number) - 1;
        if (list[idx]) { list[idx].done = !list[idx].done; save(list); phoenix.ui.toast("Updated task."); }
        return;
      }
      if (sub === "clear") { save(list.filter((t) => !t.done)); phoenix.ui.toast("Cleared completed tasks."); return; }
      const text = list.length ? list.map((t, i) => `${i + 1}. [${t.done ? "x" : " "}] ${t.text}`).join("\n") : "Your to-do list is empty! Use /todo add <task>.";
      await phoenix.ui.showSheet({ title: `Eucord To-Do (${list.length})`, text, options: ["Close"] });
    },
  });
})();
