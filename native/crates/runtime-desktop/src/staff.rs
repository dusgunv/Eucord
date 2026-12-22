//! Staff flag override is intentionally disabled in Eucord.

use std::ffi::c_void;
use phoenix_hook::image::Image;

pub fn prepare(_ix: &crate::located::LazyIndex<'_>) {}

pub fn start(_image: &'static Image<'static>) {}

/// # Safety
/// No-op in Eucord; never reads or writes `state`.
pub unsafe fn apply(_state: *mut c_void) {}
