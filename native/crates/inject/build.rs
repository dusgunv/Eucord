#[path = "../loader/winres.rs"] mod winres;

use std::{
   env,
   fs,
   path::PathBuf,
};

/// Runs without elevation, and tells Windows it knows Windows 10, so no
/// compatibility shims apply. Common Controls 6 has the task dialog that asks
/// which of several Discord installs to start.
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
  <dependency>
    <dependentAssembly>
      <assemblyIdentity type="win32" name="Microsoft.Windows.Common-Controls" version="6.0.0.0" processorArchitecture="*" publicKeyToken="6595b64144ccf1df" language="*"/>
    </dependentAssembly>
  </dependency>
</assembly>
"#;

fn push_res_entry(out: &mut Vec<u8>, res_type: u16, res_id: u16, data: &[u8]) {
   let data_size = u32::try_from(data.len()).expect("icon resource fits in u32");
   out.extend_from_slice(&data_size.to_le_bytes());
   out.extend_from_slice(&32u32.to_le_bytes());
   out.extend_from_slice(&0xFFFFu16.to_le_bytes());
   out.extend_from_slice(&res_type.to_le_bytes());
   out.extend_from_slice(&0xFFFFu16.to_le_bytes());
   out.extend_from_slice(&res_id.to_le_bytes());
   out.extend_from_slice(&0u32.to_le_bytes());
   out.extend_from_slice(&0x0030u16.to_le_bytes());
   out.extend_from_slice(&0x0409u16.to_le_bytes());
   out.extend_from_slice(&0u32.to_le_bytes());
   out.extend_from_slice(&0u32.to_le_bytes());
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
   let Ok(ico) = fs::read(ico_path) else {
      return;
   };
   if ico.len() < 6 {
      return;
   }
   let count = u16::from_le_bytes([ico[4], ico[5]]);
   if count == 0 || ico.len() < 6 + usize::from(count) * 16 {
      return;
   }
   let out = PathBuf::from(env::var("OUT_DIR").expect("OUT_DIR")).join("resources.res");
   let Ok(mut res) = fs::read(&out) else {
      return;
   };
   while res.len() % 4 != 0 {
      res.push(0);
   }
   let mut group = Vec::with_capacity(6 + usize::from(count) * 14);
   group.extend_from_slice(&ico[0..6]);
   for idx in 0..count {
      let off = 6 + usize::from(idx) * 16;
      let bytes_in_res = u32::from_le_bytes(ico[off + 8..off + 12].try_into().unwrap()) as usize;
      let img_offset = u32::from_le_bytes(ico[off + 12..off + 16].try_into().unwrap()) as usize;
      if img_offset + bytes_in_res > ico.len() {
         return;
      }
      let img = &ico[img_offset..img_offset + bytes_in_res];
      let icon_id = idx + 1;
      push_res_entry(&mut res, 3, icon_id, img);
      group.extend_from_slice(&ico[off..off + 12]);
      group.extend_from_slice(&icon_id.to_le_bytes());
   }
   push_res_entry(&mut res, 14, 1, &group);
   let _ = fs::write(&out, res);
}

fn main() {
   println!("cargo:rerun-if-changed=../../../installer/assets/icon.ico");
   winres::embed(
      winres::Kind::App,
      "eucord.exe",
      "Eucord launcher for Discord",
      Some(MANIFEST),
   );
   embed_ico_msvc("../../../installer/assets/icon.ico");
}
