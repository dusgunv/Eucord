//! Locators for hooking Desktop Phoenix's `badge-legacy-notice` info banner
//! inside the Badge Directory detail view so custom Eucord badges can display a
//! styled notice box with a clickable link.

use iced_x86::{
   Decoder,
   DecoderOptions,
   Mnemonic,
   OpKind,
   Register,
};

use crate::{
   Found,
   index::{
      Index,
      Isa,
   },
   one,
};

const BODY_KEY: &[u8] = b"BADGE_DIRECTORY_LEGACY_UNAVAILABLE_BODY";
const NOTICE_ID: &[u8] = b"badge-legacy-notice";

/// Hook targets and the `UserBadge.badge_id` field offset for custom badge
/// notice banners on x86-64 Desktop Phoenix.
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
pub struct BadgeNoticeHooks {
   /// `render_legacy_notice(out, _this, badge, cx) -> out`.
   pub render_legacy_notice:  usize,
   /// `call` instruction inside `render_legacy_notice` invoking the rich i18n
   /// formatter right after loading `BODY_KEY`.
   pub i18n_call_site:        usize,
   /// `call` instruction inside the badge detail renderer invoking
   /// `should_show_legacy_notice(&UserBadge, bool, bool) -> bool`.
   pub should_show_call_site: usize,
   /// `Fn::call` / `FnMut::call_mut` entrypoint of the notice link click
   /// closure, whose first argument starts with the captured `UserBadge`.
   pub legacy_link_click:     usize,
   /// Byte offset of `badge_id: u32` inside `UserBadge`.
   pub badge_id_offset:       usize,
}

/// Locates [`BadgeNoticeHooks`] in the currently indexed Desktop Phoenix binary.
pub fn locate(ix: &Index<'_>) -> Found<BadgeNoticeHooks> {
   if !matches!(ix.isa, Isa::X86_64 { .. }) {
      return Err("badge notice hooks require x86-64".to_owned());
   }

   let mut render_candidates = Vec::new();
   for hit in ix.text(BODY_KEY) {
      for (key_load, _) in ix.loads_of(hit..hit + 1) {
         if let Some(func) = ix.function(key_load) {
            render_candidates.push((func.start, key_load));
         }
      }
   }
   render_candidates.sort_unstable();
   render_candidates.dedup_by_key(|(start, _)| *start);
   let (render_legacy_notice, key_load) = one("render_legacy_notice", &render_candidates)?;
   let render_fn = ix.func(render_legacy_notice)?;

   let notice_loads = ix
      .text(NOTICE_ID)
      .into_iter()
      .flat_map(|hit| ix.loads_of(hit..hit + 1))
      .filter(|&(site, _)| ix.function(site).is_some_and(|f| f.start == render_legacy_notice))
      .map(|(site, _)| site)
      .collect::<Vec<_>>();
   let notice_load = one("badge-legacy-notice load", &notice_loads)?;

   let calls = render_fn.calls_at();
   let i18n_call_site = calls
      .iter()
      .copied()
      .find(|&(site, _)| site > key_load && site.saturating_sub(key_load) <= 48)
      .map(|(site, _)| site)
      .ok_or("i18n formatter call after BODY_KEY not found")?;

   let mut click_candidates = Vec::new();
   for &(site, callee) in &calls {
      if site <= notice_load {
         continue;
      }
      if let Some(target) = closure_call_from_helper(ix, callee) {
         click_candidates.push(target);
      }
   }
   click_candidates.sort_unstable();
   click_candidates.dedup();
   let legacy_link_click = one("badge legacy link click handler", &click_candidates)?;

   let detail_callers = ix
      .call_sites(render_legacy_notice)
      .into_iter()
      .filter_map(|site| ix.function(site))
      .filter(|func| func.size() > 1024)
      .map(|func| func.start)
      .collect::<Vec<_>>();
   let mut unique_details = detail_callers;
   unique_details.sort_unstable();
   unique_details.dedup();
   let detail_start = one("badge detail renderer", &unique_details)?;
   let detail_fn = ix.func(detail_start)?;

   let mut should_show_candidates = Vec::new();
   for (site, callee) in detail_fn.calls_at() {
      if let Some(badge_id_offset) = match_should_show_leaf(ix, callee) {
         should_show_candidates.push((site, badge_id_offset));
      }
   }
   should_show_candidates.sort_unstable();
   should_show_candidates.dedup();
   let (should_show_call_site, badge_id_offset) =
      one("should_show_legacy_notice call site", &should_show_candidates)?;

   Ok(BadgeNoticeHooks {
      render_legacy_notice,
      i18n_call_site,
      should_show_call_site,
      legacy_link_click,
      badge_id_offset,
   })
}

fn read_u64(ix: &Index<'_>, addr: usize) -> Option<u64> {
   let bytes = ix.image.read(addr, 8)?;
   let arr: [u8; 8] = bytes.try_into().ok()?;
   Some(u64::from_le_bytes(arr))
}

fn closure_call_from_helper(ix: &Index<'_>, helper: usize) -> Option<usize> {
   let func = ix.func(helper).ok()?;
   let size = func.size().min(0x400);
   let code = ix.image.read(helper, size)?;
   let mut decoder = Decoder::with_ip(64, code, helper as u64, DecoderOptions::NONE);
   let mut prev_lea: Option<(Register, usize)> = None;
   while decoder.can_decode() {
      let insn = decoder.decode();
      if insn.mnemonic() == Mnemonic::Lea
         && insn.op0_kind() == OpKind::Register
         && insn.op1_kind() == OpKind::Memory
         && insn.memory_base() == Register::RIP
      {
         let target = usize::try_from(insn.memory_displacement64()).ok();
         prev_lea = target.map(|addr| (insn.op0_register(), addr));
         continue;
      }
      if let Some((reg, vtable)) = prev_lea
         && insn.mnemonic() == Mnemonic::Mov
         && insn.op0_kind() == OpKind::Memory
         && insn.memory_displacement64() == 0x38
         && insn.op1_kind() == OpKind::Register
         && insn.op1_register() == reg
      {
         let cap_size = read_u64(ix, vtable.checked_add(8)?)?;
         let cap_align = read_u64(ix, vtable.checked_add(16)?)?;
         let call_mut = usize::try_from(read_u64(ix, vtable.checked_add(32)?)?).ok()?;
         let call = usize::try_from(read_u64(ix, vtable.checked_add(40)?)?).ok()?;
         if (0x100..=0x400).contains(&cap_size)
            && cap_align == 8
            && call_mut == call
            && ix.func(call).is_ok()
         {
            return Some(call);
         }
      }
      prev_lea = None;
   }
   None
}

fn match_should_show_leaf(ix: &Index<'_>, callee: usize) -> Option<usize> {
   let code = ix.image.read(callee, 48)?;
   let mut decoder = Decoder::with_ip(64, code, callee as u64, DecoderOptions::NONE);
   let first = decoder.decode();
   if first.mnemonic() != Mnemonic::Or
      || first.op0_kind() != OpKind::Register
      || first.op0_register() != Register::R8L
      || first.op1_kind() != OpKind::Memory
      || first.memory_base() != Register::RCX
   {
      return None;
   }
   let earnable_off = usize::try_from(first.memory_displacement64()).ok()?;
   if !(0x100..=0x400).contains(&earnable_off) {
      return None;
   }

   let mut badge_id_off = None;
   let mut has_not_r8l = false;
   let mut has_and_r8l_dl = false;
   for _ in 0..12 {
      if !decoder.can_decode() {
         break;
      }
      let insn = decoder.decode();
      match insn.mnemonic() {
         Mnemonic::Ret => {
            return (has_not_r8l && has_and_r8l_dl).then_some(badge_id_off).flatten();
         },
         Mnemonic::Not
            if insn.op0_kind() == OpKind::Register && insn.op0_register() == Register::R8L =>
         {
            has_not_r8l = true;
         },
         Mnemonic::And
            if insn.op0_kind() == OpKind::Register
               && insn.op0_register() == Register::R8L
               && insn.op1_kind() == OpKind::Register
               && insn.op1_register() == Register::DL =>
         {
            has_and_r8l_dl = true;
         },
         Mnemonic::Mov | Mnemonic::Cmp => {
            let mem_op = if insn.op0_kind() == OpKind::Memory {
               Some(0)
            } else if insn.op1_kind() == OpKind::Memory {
               Some(1)
            } else {
               None
            };
            if mem_op.is_some()
               && insn.memory_base() == Register::RCX
               && insn.memory_index() == Register::None
               && let Some(off) = usize::try_from(insn.memory_displacement64()).ok()
               && off < earnable_off
               && earnable_off - off <= 16
               && insn.memory_size().size() == 4
            {
               badge_id_off = Some(off);
            }
         },
         _ => {},
      }
   }
   None
}
