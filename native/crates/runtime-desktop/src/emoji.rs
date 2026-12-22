//! Phoenix's emoji check, which while a plugin holds an
//! `phoenix.messages.onEmojiPick` handler stops locking emojis that need Nitro
//! in the message box. The picker and autocomplete then insert them like any
//! other, and `onSend` sees them in the message Phoenix posts.

use std::sync::{
   OnceLock,
   atomic::{
      AtomicBool,
      Ordering,
   },
};

use phoenix_hook::image::Image;
use phoenix_sigs::locate;

/// `getEmojiUnavailableReason(&Emoji, &EmojiContext) -> u8`, or a function
/// that inlines it and takes up to [`ARGS`] arguments.
type CheckFn = unsafe extern "C" fn(
   usize,
   usize,
   usize,
   usize,
   usize,
   usize,
   usize,
   usize,
) -> u8;

/// The arguments the detour forwards, the most `locate::emoji_check` reports.
const ARGS: usize = 8;

/// `EmojiContext.intention` for the message box.
const CHAT: u8 = 3;
const PREMIUM_LOCKED: u8 = 2;
const USABLE: u8 = 0xFF;

static UNLOCKED: AtomicBool = AtomicBool::new(false);
static WASM_UNLOCKED: AtomicBool = AtomicBool::new(false);
/// The original check, the argument holding the context and the context's
/// intention offset.
static CHECK: OnceLock<(CheckFn, usize, usize)> = OnceLock::new();

/// Hooks the check from [`crate::prepare`], before Discord's threads run.
pub fn install(_image: &Image<'static>, _ix: &crate::located::LazyIndex<'_>) {
   log::info!("emoji premium unlock: disabled in Eucord");
}

/// While `on`, emojis Phoenix keeps for Nitro count as usable in the message
/// box. Reactions, statuses and the rest keep Phoenix's answer.
pub fn unlock(on: bool) {
   UNLOCKED.store(on, Ordering::Release);
}

/// [`unlock`] for wasm plugins, which hold it apart from JS ones.
pub fn unlock_wasm(on: bool) {
   WASM_UNLOCKED.store(on, Ordering::Release);
}

extern "C" fn unavailable_reason(
   a0: usize,
   a1: usize,
   a2: usize,
   a3: usize,
   a4: usize,
   a5: usize,
   a6: usize,
   a7: usize,
) -> u8 {
   // The jump is written just before `CHECK` is set, all before Discord runs.
   let &(original, slot, intention) = CHECK.wait();
   // SAFETY: the trampoline runs the original check with Phoenix's arguments,
   // and the ones past those it reads are never read.
   let reason = unsafe { original(a0, a1, a2, a3, a4, a5, a6, a7) };
   let unlocked = UNLOCKED.load(Ordering::Acquire) || WASM_UNLOCKED.load(Ordering::Acquire);
   if reason != PREMIUM_LOCKED || !unlocked {
      return reason;
   }
   let context = [a0, a1, a2, a3, a4, a5, a6, a7][slot] as *const u8;
   // SAFETY: Phoenix passes a live context, and the original just read this
   // byte of it.
   if unsafe { *context.add(intention) } == CHAT {
      USABLE
   } else {
      reason
   }
}
