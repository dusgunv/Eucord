<div align="center">

<img src="assets/logo.png" width="144" style="border-radius: 24px;" alt="Eucord Logo" />

# Eucord

A 100% original client mod, theme & wallpaper studio, and crash-safe plugin suite for **Standard Discord** (Stable, PTB, Canary) and **Discord Phoenix** (Rust + GPUI).

[![Release](https://img.shields.io/github/v/release/dusgunv/Eucord?label=Release&style=flat-square&color=52c987&v=2.0.0)](https://github.com/dusgunv/Eucord/releases/tag/v2.0.0)
[![Downloads](https://img.shields.io/github/downloads/dusgunv/Eucord/v2.0.0/total?label=Downloads&style=flat-square&color=72b9ad&v=2.0.0)](https://github.com/dusgunv/Eucord/releases/tag/v2.0.0)
[![License](https://img.shields.io/badge/License-EUPL--1.2-e4c26b?style=flat-square)](LICENSE)

[**Download (EucordInstaller.exe)**](https://github.com/dusgunv/Eucord/releases/download/v2.0.0/EucordInstaller.exe) · [**Releases**](https://github.com/dusgunv/Eucord/releases/tag/v2.0.0) · [**Features**](#features)

</div>

---

## Install

1. Download and run [**EucordInstaller.exe**](https://github.com/dusgunv/Eucord/releases/latest/download/EucordInstaller.exe) (self-contained offline installer supporting both **Standard Discord** and **Discord Phoenix**, bundled with **142 original crash-safe plugins**).
2. Select your Discord installation (**Standard Discord** or **Discord Phoenix** — Stable, PTB, Canary, or Standalone) and click **Install**.
3. Open **User Settings → Eucord** (Discord Phoenix) or press **`Ctrl+Shift+E`** / click the **Eucord cat button** (Standard Discord) to manage plugins, themes, wallpapers, and custom badges.

## Features

- **Dual Client Support:** Works on **Standard Electron Discord** (`Stable`, `PTB`, `Canary`) AND **Discord Phoenix** (Rust + GPUI).
- **Theme & Wallpaper Studio + Auto-Adjust (Otomatik Ayarlama):**
  - Drag and drop any PNG, JPG, WebP, or GIF background wallpaper.
  - **Auto-Adjust** extracts the image's dominant color clusters and luminance to automatically calculate harmonious glass surfaces, backdrop blur, vignette dimming, vibrant accent colors, and WCAG-readable text contrast.
  - Full live theme editor with sliders, 6 handcrafted original presets, raw `.theme.css` editor, export/import, and real-time preview.
- **Badge & Profile Design Studio:**
  - Drag-and-drop badge image uploads (PNG, GIF, WebP) with shape framing, custom glow, hover animations, and **automatic live profile & chat preview**.
  - Syncs with the shared Eucord badge server and previews uploaded badges locally right away.
- **142 Original, Crash-Safe Plugins:** Written 100% from scratch exclusively for Eucord (zero Vencord code or branding) across Profiles & Badges, Themes & UI, Chat & Formatting, Voice & Media, Server & Community, Productivity & Focus, Developer Tools, and Fun & Games — engineered with isolated error boundaries and unique commands so enabling **all 142 plugins simultaneously** runs with zero errors or crashes.
- **Stream Fix & SHA-256 Verified Updates:** Optional H.265/AV1 hardware decode fallback for older GPUs and signed/verified update manifests.

## Repository Layout

```text
├── assets/          # Eucord brand assets (logo.png)
├── electron/        # Original Standard Discord (Electron) injector, preload & renderer
├── native/          # Discord Phoenix native core, GPUI UI, Studio server & injector
├── installer/       # Unified Windows GUI installer (Rust + tao/wry)
├── dist/plugins/    # 142 original crash-safe plugins (.js)
├── badge-server/    # Shared badge, asset upload & release server (Cloudflare Worker + KV)
├── discord-bot/     # Community Discord bot
├── publish-release.ps1
└── LICENSE          # EUPL-1.2
```

## Build from Source

Requires Windows 10/11 x64, Rust toolchain, and LLVM (`LIBCLANG_PATH`).

```powershell
$env:PATH = "C:\Program Files\LLVM\bin;$env:USERPROFILE\.cargo\bin;$env:PATH"
$env:LIBCLANG_PATH = "C:\Program Files\LLVM\bin"
$env:RUSTFLAGS = "-C target-feature=+crt-static"

cargo build --manifest-path native/Cargo.toml --release -p phoenix-inject -p phoenix-loader

Copy-Item native\target\release\phoenix-inject.exe dist\eucord.exe
Copy-Item native\target\release\phoenix.dll dist\eucord.dll

Remove-Item Env:RUSTFLAGS
cargo build --manifest-path installer/Cargo.toml --release
Copy-Item installer\target\release\EucordInstaller.exe dist\EucordInstaller.exe
Copy-Item installer\target\release\EucordInstaller.exe EucordInstaller.exe
```

## License

- Licensed under [EUPL-1.2](LICENSE).
- Discord authentication tokens are never transmitted to third-party servers.
- Third-party client modifications may violate Discord's Terms of Service; use at your own risk.
