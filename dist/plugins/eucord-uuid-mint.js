// @description Generate RFC-4122 style UUID v4 identifiers and short random slugs (/uuid).
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
const genUuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
  phoenix.commands?.register?.({
    name: "uuid",
    description: "Generate and copy a fresh UUID v4",
    execute: () => {
      const u = genUuid();
      phoenix.ui.copy(u);
      phoenix.ui.toast(`Copied UUID: ${u}`);
    },
  });
})();
