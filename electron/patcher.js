/**
 * Eucord Electron Main-Process Injector (100% Original)
 * Safely loads before Discord's core.asar, attaches Eucord's preload wrapper,
 * manages local state/assets in %LOCALAPPDATA%\Eucord\electron-data, and never
 * interrupts Discord startup if anything fails.
 */
"use strict";

if (!global.__EUCORD_ELECTRON_PATCHED__) {
  global.__EUCORD_ELECTRON_PATCHED__ = true;

  try {
    const fs = require("fs");
    const path = require("path");
    const crypto = require("crypto");
    const electron = require("electron");
    const { app, ipcMain, shell, session, BrowserWindow } = electron;

    const EUCORD_DIR = __dirname;
    const DATA_DIR = path.join(path.dirname(EUCORD_DIR), "electron-data");
    const ASSETS_DIR = path.join(DATA_DIR, "assets");
    const STATE_FILE = path.join(DATA_DIR, "state.json");
    const PRELOAD_PATH = path.join(EUCORD_DIR, "preload.js");
    const LOGO_PATH = path.join(EUCORD_DIR, "logo.png");

    const ensureDirs = () => {
      try {
        fs.mkdirSync(ASSETS_DIR, { recursive: true });
      } catch {}
    };
    ensureDirs();

    const readState = () => {
      try {
        if (!fs.existsSync(STATE_FILE)) return {};
        const parsed = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
        return parsed && typeof parsed === "object" ? parsed : {};
      } catch {
        return {};
      }
    };

    const writeState = (patch) => {
      try {
        ensureDirs();
        const merged = { ...readState(), ...(patch && typeof patch === "object" ? patch : {}) };
        const tmp = `${STATE_FILE}.tmp.${process.pid}`;
        fs.writeFileSync(tmp, JSON.stringify(merged, null, 2), "utf8");
        fs.renameSync(tmp, STATE_FILE);
        return { ok: true, state: merged };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    };

    const readLogoDataUri = () => {
      try {
        if (fs.existsSync(LOGO_PATH)) {
          return "data:image/png;base64," + fs.readFileSync(LOGO_PATH).toString("base64");
        }
      } catch {}
      return "";
    };

    ipcMain.handle("eucord:getState", () => readState());
    ipcMain.handle("eucord:saveState", (_ev, patch) => writeState(patch));
    ipcMain.handle("eucord:getLogo", () => readLogoDataUri());
    ipcMain.handle("eucord:openFolder", () => {
      ensureDirs();
      void shell.openPath(DATA_DIR);
      return { ok: true };
    });
    ipcMain.handle("eucord:openUrl", (_ev, rawUrl) => {
      const s = String(rawUrl || "").trim();
      if (s.startsWith("https://") || s.startsWith("http://")) {
        void shell.openExternal(s);
        return { ok: true };
      }
      return { ok: false };
    });
    ipcMain.handle("eucord:saveAsset", (_ev, payload) => {
      try {
        ensureDirs();
        const dataUrl = String(payload?.dataUrl || "");
        const sep = dataUrl.indexOf(";base64,");
        if (!dataUrl.startsWith("data:image/") || sep === -1) {
          return { ok: false, error: "Invalid image data" };
        }
        const mime = dataUrl.slice(5, sep).toLowerCase();
        const ext = mime.includes("gif") ? "gif" : mime.includes("webp") ? "webp" : mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
        const buf = Buffer.from(dataUrl.slice(sep + 8), "base64");
        if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
          return { ok: false, error: "Image must be under 10 MB" };
        }
        const hash = crypto.createHash("sha256").update(buf).digest("hex").slice(0, 16);
        const fileName = `${payload?.kind === "wallpaper" ? "wp" : "badge"}_${hash}.${ext}`;
        fs.writeFileSync(path.join(ASSETS_DIR, fileName), buf);
        return { ok: true, fileName, dataUrl };
      } catch (e) {
        return { ok: false, error: String(e) };
      }
    });

    // Patch BrowserWindow so Discord's main window loads Eucord's preload wrapper.
    class EucordBrowserWindow extends BrowserWindow {
      constructor(options) {
        const opts = options && typeof options === "object" ? { ...options } : {};
        try {
          const wp = opts.webPreferences ? { ...opts.webPreferences } : {};
          const isMainLike = Boolean(wp.preload) && !String(opts.title || "").toLowerCase().includes("updater");
          if (isMainLike && fs.existsSync(PRELOAD_PATH)) {
            const origPreload = wp.preload;
            const args = Array.isArray(wp.additionalArguments) ? [...wp.additionalArguments] : [];
            args.push(`--eucord-orig-preload=${origPreload}`);
            wp.additionalArguments = args;
            wp.preload = PRELOAD_PATH;
            opts.webPreferences = wp;
          }
        } catch (err) {
          console.error("[Eucord] BrowserWindow preload wrap skipped:", err);
        }
        super(opts);
      }
    }
    Object.assign(EucordBrowserWindow, BrowserWindow);
    Object.setPrototypeOf(EucordBrowserWindow, BrowserWindow);

    const electronExports = new Proxy(electron, {
      get(target, prop, receiver) {
        if (prop === "BrowserWindow") return EucordBrowserWindow;
        return Reflect.get(target, prop, receiver);
      },
    });
    const electronPath = require.resolve("electron");
    if (require.cache[electronPath]) {
      require.cache[electronPath].exports = electronExports;
    }

    // Relax CSP cleanly for data:/blob: images and Eucord's badge/update worker.
    app.whenReady().then(() => {
      try {
        session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
          const headers = details.responseHeaders || {};
          for (const key of Object.keys(headers)) {
            if (key.toLowerCase() === "content-security-policy") {
              headers[key] = headers[key].map((policy) =>
                String(policy)
                  .replace(/img-src\s+/i, "img-src data: blob: https://eucord-badges.camexilekod.workers.dev https: ")
                  .replace(/connect-src\s+/i, "connect-src https://eucord-badges.camexilekod.workers.dev https://api.github.com ")
                  .replace(/style-src\s+/i, "style-src 'unsafe-inline' ")
              );
            }
          }
          callback({ responseHeaders: headers });
        });
      } catch (err) {
        console.error("[Eucord] CSP hook skipped:", err);
      }
    }).catch(() => {});
  } catch (err) {
    console.error("[Eucord] Main patcher error (falling back cleanly to stock Discord):", err);
  }
}
