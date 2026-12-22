// @description Collapse or restore the channel sidebar for wide distraction-free reading with /sidebar.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
let collapsedUndo = null;
  const toggle = () => {
    try {
      if (collapsedUndo) { collapsedUndo(); collapsedUndo = null; phoenix.ui.toast("Sidebar restored."); }
      else if (typeof phoenix.ui?.collapseChannels === "function") { collapsedUndo = phoenix.ui.collapseChannels(); phoenix.ui.toast("Sidebar collapsed."); }
      else { phoenix.ui.toast("Sidebar collapse unavailable on this build."); }
    } catch {}
  };
  phoenix.commands?.register?.({ name: "sidebar", description: "Toggle collapsible channel sidebar", execute: toggle });
  phoenix.onUnload?.(() => { try { collapsedUndo?.(); } catch {} collapsedUndo = null; });
})();
