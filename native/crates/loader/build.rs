#[path = "winres.rs"] mod winres;

fn main() {
   winres::embed(
      winres::Kind::Dll,
      "eucord.dll",
      "Eucord runtime for Discord Phoenix",
      None,
   );
}
