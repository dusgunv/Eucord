#[path = "../native/crates/loader/winres.rs"]
mod winres;

use std::{
   env,
   fs,
   path::PathBuf,
};

const MANIFEST: &str = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<assembly xmlns="urn:schemas-microsoft-com:asm.v1" manifestVersion="1.0">
  <trustInfo xmlns="urn:schemas-microsoft-com:asm.v3">
    <security>
      <requestedPrivileges>
        <requestedExecutionLevel level="asInvoker" uiAccess="false"/>
      </requestedPrivileges>
    </security>
  </trustInfo>
  <compatibility xmlns="urn:schemas-microsoft-com:compatibility.v1">
    <application>
      <supportedOS Id="{8e0f7a12-bfb3-4fe8-b9a5-48fd50a15a9a}"/>
    </application>
  </compatibility>
  <application xmlns="urn:schemas-microsoft-com:asm.v3">
    <windowsSettings>
      <dpiAware xmlns="http://schemas.microsoft.com/SMI/2005/WindowsSettings">true/pm</dpiAware>
      <dpiAwareness xmlns="http://schemas.microsoft.com/SMI/2016/WindowsSettings">PerMonitorV2</dpiAwareness>
    </windowsSettings>
  </application>
  <dependency>
    <dependentAssembly>
      <assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/>
    </dependentAssembly>
  </dependency>
</assembly>
"#;

fn push_res_entry(out: &mut Vec<u8>, res_type: u16, res_id: u16, data: &[u8]) {
   // Standard 32-byte Win32 .res RESOURCEHEADER for numeric type & name IDs.
   let data_size = u32::try_from(data.len()).expect("icon resource fits in u32");
   out.extend_from_slice(&data_size.to_le_bytes());
   out.extend_from_slice(&32u32.to_le_bytes()); // HeaderSize
   out.extend_from_slice(&0xFFFFu16.to_le_bytes());
   out.extend_from_slice(&res_type.to_le_bytes());
   out.extend_from_slice(&0xFFFFu16.to_le_bytes());
   out.extend_from_slice(&res_id.to_le_bytes());
   out.extend_from_slice(&0u32.to_le_bytes()); // DataVersion
   out.extend_from_slice(&0x0030u16.to_le_bytes()); // MemoryFlags (MOVEABLE | PURE)
   out.extend_from_slice(&0x0409u16.to_le_bytes()); // LanguageId (en-US)
   out.extend_from_slice(&0u32.to_le_bytes()); // Version
   out.extend_from_slice(&0u32.to_le_bytes()); // Characteristics
   out.extend_from_slice(data);
   while out.len() % 4 != 0 {
      out.push(0);
   }
}

fn embed_ico_msvc(ico_path: &str) {
   if env::var("CARGO_CFG_TARGET_OS").as_deref() != Ok("windows")
      || env::var("CARGO_CFG_TARGET_ENV").as_deref() != Ok("msvc")
   {
      return;
   }
   let ico = fs::read(ico_path).expect("reading assets/icon.ico");
   assert!(ico.len() >= 6, "icon.ico too small");
   let count = u16::from_le_bytes([ico[4], ico[5]]);
   assert!(count > 0 && ico.len() >= 6 + usize::from(count) * 16, "invalid icon.ico header");

   // Append icon entries directly onto `resources.res` written by `winres::embed`
   // because MSVC `link.exe` rejects passing multiple `.res` files (LNK1241).
   let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR")).join("resources.res");
   let mut res = fs::read(&out).expect("reading resources.res");
   while res.len() % 4 != 0 {
      res.push(0);
   }

   let mut group = Vec::with_capacity(6 + usize::from(count) * 14);
   group.extend_from_slice(&ico[0..6]); // idReserved, idType=1, idCount
   for idx in 0..count {
      let off = 6 + usize::from(idx) * 16;
      let bytes_in_res = u32::from_le_bytes(ico[off + 8..off + 12].try_into().unwrap()) as usize;
      let img_offset = u32::from_le_bytes(ico[off + 12..off + 16].try_into().unwrap()) as usize;
      let img = &ico[img_offset..img_offset + bytes_in_res];
      let icon_id = idx + 1;
      push_res_entry(&mut res, 3, icon_id, img); // RT_ICON = 3
      group.extend_from_slice(&ico[off..off + 12]);
      group.extend_from_slice(&icon_id.to_le_bytes());
   }
   push_res_entry(&mut res, 14, 1, &group); // RT_GROUP_ICON = 14

   fs::write(&out, res).expect("updating resources.res");
}

fn generate_bundled_plugins() {
   let plugins_dir = PathBuf::from("../dist/plugins");
   let mut files: Vec<String> = fs::read_dir(&plugins_dir)
      .expect("reading ../dist/plugins")
      .flatten()
      .filter_map(|e| {
         let name = e.file_name().to_string_lossy().into_owned();
         (e.path().is_file() && name.ends_with(".js")).then_some(name)
      })
      .collect();
   files.sort();

   let mut code = String::from("const BUNDLED_PLUGINS: &[(&str, &[u8])] = &[\n");
   for name in &files {
      let abs = fs::canonicalize(plugins_dir.join(name))
         .expect("canonicalizing plugin path");
      let path_str = abs.to_string_lossy().replace('\\', "/");
      let path_str = path_str.strip_prefix("//?/").unwrap_or(&path_str);
      code.push_str(&format!("   ({name:?}, include_bytes!({path_str:?})),\n"));
   }
   code.push_str("];\n");

   let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR")).join("bundled_plugins.rs");
   fs::write(out, code).expect("writing bundled_plugins.rs");
}

fn main() {
   println!("cargo:rerun-if-changed=../dist/eucord.exe");
   println!("cargo:rerun-if-changed=../dist/eucord.dll");
   println!("cargo:rerun-if-changed=../dist/LICENSE-EUPL-1.2.txt");
   println!("cargo:rerun-if-changed=../dist/NOTICE.txt");
   println!("cargo:rerun-if-changed=../dist/plugins");
   println!("cargo:rerun-if-changed=../electron/patcher.js");
   println!("cargo:rerun-if-changed=../electron/preload.js");
   println!("cargo:rerun-if-changed=../electron/renderer.js");
   println!("cargo:rerun-if-changed=src/ui.html");
   println!("cargo:rerun-if-changed=assets/logo.png");
   println!("cargo:rerun-if-changed=assets/icon.ico");
   println!("cargo:rerun-if-changed=assets/icon64.rgba");
   println!("cargo:rerun-if-changed=assets/logo.b64");
   generate_bundled_plugins();
   winres::embed(
      winres::Kind::App,
      "EucordInstaller.exe",
      "Eucord Installer (Discord & Discord Phoenix)",
      Some(MANIFEST),
   );
   embed_ico_msvc("assets/icon.ico");
}
