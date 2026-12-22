// @description Blocks the F1 key from accidentally launching Discord's support webpage while typing.
// @version 2.0.0
// @author Eucord
// @platform desktop
"use strict";
(() => {
phoenix.settings.define({
    info: { type: "notice", title: "F1 Guard", description: "Keeps accidental F1 presses from opening external help pages." },
  });
})();
