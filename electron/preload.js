/**
 * Eucord Electron Preload Wrapper (100% Original)
 * Executes Discord's original preload script untouched, exposes a safe minimal
 * IPC bridge for Eucord state/assets, and injects Eucord's renderer module.
 */
"use strict";

const fs = require("fs");
const path = require("path");
const { ipcRenderer, contextBridge, webFrame } = require("electron");

// 1) Load Discord's original preload script first.
try {
  const arg = process.argv.find((a) => typeof a === "string" && a.startsWith("--eucord-orig-preload="));
  if (arg) {
    const origPreload = arg.slice("--eucord-orig-preload=".length);
    if (origPreload && fs.existsSync(origPreload)) {
      require(origPreload);
    }
  }
} catch (err) {
  console.error("[Eucord] Original preload chain error:", err);
}

// 2) Expose safe Eucord IPC API to the renderer world.
const api = {
  version: "2.0.0",
  platform: "electron",
  getState: () => ipcRenderer.invoke("eucord:getState"),
  saveState: (patch) => ipcRenderer.invoke("eucord:saveState", patch),
  saveAsset: (payload) => ipcRenderer.invoke("eucord:saveAsset", payload),
  getLogo: () => ipcRenderer.invoke("eucord:getLogo"),
  openFolder: () => ipcRenderer.invoke("eucord:openFolder"),
  openUrl: (url) => ipcRenderer.invoke("eucord:openUrl", url),
};

try {
  if (process.contextIsolated) {
    contextBridge.exposeInMainWorld("EucordNative", api);
  } else {
    window.EucordNative = api;
  }
} catch {
  try { window.EucordNative = api; } catch {}
}

// 3) Inject Eucord's renderer runtime into the main page world once ready.
const injectRenderer = () => {
  try {
    const rendererPath = path.join(__dirname, "renderer.js");
    if (!fs.existsSync(rendererPath)) return;
    const source = fs.readFileSync(rendererPath, "utf8");
    void webFrame.executeJavaScript(source, true).catch((err) => {
      console.error("[Eucord] Renderer execution error:", err);
    });
  } catch (err) {
    console.error("[Eucord] Renderer inject error:", err);
  }
};

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", injectRenderer, { once: true });
} else {
  setTimeout(injectRenderer, 50);
}
