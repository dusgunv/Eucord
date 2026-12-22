//! Discord's own Stable, PTB and Canary installs on Windows, shared by the
//! launcher, `crates/loader` and `crates/runtime-desktop` (which include this
//! file), so all three pick the same install and the same Sunbird home.
//!
//! Discord's updater unpacks each build into `<root>\phoenix-<version>` beside
//! `<root>\Update.exe`, and Phoenix keeps that install's data in
//! `<root>\phoenix` (it sets `LIBDISCORD_DATA_DIR` there when unset).

use std::path::{
   Path,
   PathBuf,
};

/// Prefix of the build folders Discord's updater unpacks.
const BUILD_PREFIX: &str = "phoenix-";

/// The version in a build folder's name, `phoenix-2.0.101223`.
pub fn build_version(name: &str) -> Option<Vec<u32>> {
   name
      .strip_prefix(BUILD_PREFIX)?
      .split('.')
      .map(|part| part.parse().ok())
      .collect()
}

/// The channel install holding `build` when Discord's updater manages it.
/// The versioned name and the updater beside it mark one, so a lone folder
/// named like a build is not one.
pub fn root(build: &Path) -> Option<&Path> {
   build_version(build.file_name()?.to_str()?)?;
   build
      .parent()
      .filter(|root| root.join("Update.exe").is_file())
}

/// Phoenix's newer sibling data folder (`%LOCALAPPDATA%\<Channel>-PhoenixData`),
/// used by Discord Phoenix 2.0.1014xx+.
pub fn phoenix_data_dir(root: &Path) -> Option<PathBuf> {
   let name = root.file_name()?;
   let mut sibling = name.to_os_string();
   sibling.push("-PhoenixData");
   Some(root.with_file_name(sibling))
}

/// Phoenix's data folder for `build`, the parent of Eucord's home.
/// Prefers `<root>-PhoenixData` when present (or on Phoenix 2.0.101400+), since
/// newer Phoenix builds move legacy `<root>\phoenix` aside into `*.unmerged*`.
pub fn data_dir(build: &Path) -> Option<PathBuf> {
   let root = root(build)?;
   if let Some(sibling) = phoenix_data_dir(root) {
      let newer = build
         .file_name()
         .and_then(|n| n.to_str())
         .and_then(build_version)
         .is_some_and(|v| v.as_slice() >= [2, 0, 101400].as_slice());
      if sibling.is_dir() || (newer && !root.join("phoenix").is_dir()) {
         return Some(sibling);
      }
   }
   Some(root.join("phoenix"))
}
