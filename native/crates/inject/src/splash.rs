//! Minimalist borderless dark splash window shown while `eucord.exe` downloads
//! an update. Keeps one single quiet window across all files (DLL, launcher,
//! and plugins) and falls back to running silently if window creation fails.

use std::{
   ffi::{
      OsStr,
      c_void,
   },
   mem::size_of,
   os::windows::ffi::OsStrExt as _,
   ptr,
   sync::{
      Mutex,
      PoisonError,
      atomic::{
         AtomicBool,
         AtomicU32,
         Ordering,
      },
   },
   thread,
};

type Handle = *mut c_void;

const WIDTH: i32 = 348;
const HEIGHT: i32 = 104;

const WS_POPUP: u32 = 0x8000_0000;
const WS_EX_TOPMOST: u32 = 0x0000_0008;
const WS_EX_TOOLWINDOW: u32 = 0x0000_0080;
const SW_SHOW: i32 = 5;
const SM_CXSCREEN: i32 = 0;
const SM_CYSCREEN: i32 = 1;
const GWLP_USERDATA: i32 = -21;

const WM_DESTROY: u32 = 0x0002;
const WM_PAINT: u32 = 0x000F;
const WM_ERASEBKGND: u32 = 0x0014;
const WM_NCCREATE: u32 = 0x0081;
const WM_TIMER: u32 = 0x0113;

const TIMER_ID: usize = 1;
const TRANSPARENT: i32 = 1;
const DT_LEFT: u32 = 0x0000;
const DT_VCENTER: u32 = 0x0004;
const DT_SINGLELINE: u32 = 0x0020;
const DT_END_ELLIPSIS: u32 = 0x8000;
const SRCCOPY: u32 = 0x00CC_0020;
const CLEARTYPE_QUALITY: u32 = 5;
const PS_SOLID: i32 = 0;
const PS_NULL: i32 = 5;

const DWMWA_WINDOW_CORNER_PREFERENCE: u32 = 33;
const DWMWA_BORDER_COLOR: u32 = 34;
const DWMWCP_ROUND: u32 = 2;

// Win32 COLORREF uses 0x00BBGGRR byte order.
const COL_BG: u32 = 0x001A_1817;
const COL_BORDER: u32 = 0x003D_3835;
const COL_TRACK: u32 = 0x002E_2A28;
const COL_EMERALD: u32 = 0x0087_C952;
const COL_TEXT: u32 = 0x00F5_F3F2;
const COL_MUTED: u32 = 0x00B2_ABA6;

#[repr(C)]
struct Rect {
   left:   i32,
   top:    i32,
   right:  i32,
   bottom: i32,
}

#[repr(C)]
struct PaintStruct {
   hdc:          Handle,
   f_erase:      i32,
   rc_paint:     Rect,
   f_restore:    i32,
   f_inc_update: i32,
   rgb_reserved: [u8; 32],
}

#[repr(C)]
struct Msg {
   hwnd:    Handle,
   message: u32,
   w_param: usize,
   l_param: isize,
   time:    u32,
   pt_x:    i32,
   pt_y:    i32,
}

type WndProc = unsafe extern "system" fn(Handle, u32, usize, isize) -> isize;

#[repr(C)]
struct WndClassExW {
   cb_size:         u32,
   style:           u32,
   lpfn_wnd_proc:   WndProc,
   cb_cls_extra:    i32,
   cb_wnd_extra:    i32,
   h_instance:      Handle,
   h_icon:          Handle,
   h_cursor:        Handle,
   hbr_background:  Handle,
   lpsz_menu_name:  *const u16,
   lpsz_class_name: *const u16,
   h_icon_sm:       Handle,
}

#[link(name = "kernel32")]
unsafe extern "system" {
   fn GetModuleHandleW(name: *const u16) -> Handle;
   fn LoadLibraryW(name: *const u16) -> Handle;
   fn GetProcAddress(module: Handle, name: *const i8) -> *const c_void;
}

#[link(name = "user32")]
unsafe extern "system" {
   fn RegisterClassExW(wc: *const WndClassExW) -> u16;
   fn UnregisterClassW(name: *const u16, instance: Handle) -> i32;
   fn CreateWindowExW(
      ex_style: u32,
      class_name: *const u16,
      window_name: *const u16,
      style: u32,
      x: i32,
      y: i32,
      width: i32,
      height: i32,
      parent: Handle,
      menu: Handle,
      instance: Handle,
      param: *const c_void,
   ) -> Handle;
   fn DestroyWindow(hwnd: Handle) -> i32;
   fn ShowWindow(hwnd: Handle, cmd: i32) -> i32;
   fn UpdateWindow(hwnd: Handle) -> i32;
   fn GetSystemMetrics(index: i32) -> i32;
   fn GetMessageW(msg: *mut Msg, hwnd: Handle, min: u32, max: u32) -> i32;
   fn DispatchMessageW(msg: *const Msg) -> isize;
   fn PostQuitMessage(code: i32);
   fn DefWindowProcW(hwnd: Handle, msg: u32, w_param: usize, l_param: isize) -> isize;
   fn SetTimer(hwnd: Handle, id: usize, elapse: u32, func: *const c_void) -> usize;
   fn KillTimer(hwnd: Handle, id: usize) -> i32;
   fn InvalidateRect(hwnd: Handle, rect: *const Rect, erase: i32) -> i32;
   fn BeginPaint(hwnd: Handle, ps: *mut PaintStruct) -> Handle;
   fn EndPaint(hwnd: Handle, ps: *const PaintStruct) -> i32;
   fn FillRect(hdc: Handle, rect: *const Rect, brush: Handle) -> i32;
   fn DrawTextW(hdc: Handle, text: *const u16, count: i32, rect: *mut Rect, format: u32) -> i32;
   fn SetWindowLongPtrW(hwnd: Handle, index: i32, value: isize) -> isize;
   fn GetWindowLongPtrW(hwnd: Handle, index: i32) -> isize;
}

#[link(name = "gdi32")]
unsafe extern "system" {
   fn CreateCompatibleDC(hdc: Handle) -> Handle;
   fn DeleteDC(hdc: Handle) -> i32;
   fn CreateCompatibleBitmap(hdc: Handle, cx: i32, cy: i32) -> Handle;
   fn BitBlt(
      dst: Handle,
      x: i32,
      y: i32,
      cx: i32,
      cy: i32,
      src: Handle,
      sx: i32,
      sy: i32,
      rop: u32,
   ) -> i32;
   fn CreateSolidBrush(color: u32) -> Handle;
   fn CreatePen(style: i32, width: i32, color: u32) -> Handle;
   fn CreateFontW(
      height: i32,
      width: i32,
      escapement: i32,
      orientation: i32,
      weight: i32,
      italic: u32,
      underline: u32,
      strike_out: u32,
      charset: u32,
      out_prec: u32,
      clip_prec: u32,
      quality: u32,
      pitch: u32,
      face: *const u16,
   ) -> Handle;
   fn SelectObject(hdc: Handle, obj: Handle) -> Handle;
   fn DeleteObject(obj: Handle) -> i32;
   fn RoundRect(hdc: Handle, l: i32, t: i32, r: i32, b: i32, w: i32, h: i32) -> i32;
   fn Ellipse(hdc: Handle, l: i32, t: i32, r: i32, b: i32) -> i32;
   fn SetBkMode(hdc: Handle, mode: i32) -> i32;
   fn SetTextColor(hdc: Handle, color: u32) -> u32;
}

pub struct State {
   subtitle: Mutex<String>,
   /// Progress in `[0, 1000]`. `0` shows a subtle sliding bar.
   permille: AtomicU32,
   tick:     AtomicU32,
   done:     AtomicBool,
}

impl State {
   pub fn set(&self, permille: u32, subtitle: impl Into<String>) {
      self.permille.store(permille.min(1000), Ordering::Relaxed);
      *self.subtitle.lock().unwrap_or_else(PoisonError::into_inner) = subtitle.into();
   }

   pub fn set_progress(&self, permille: u32) {
      self.permille.store(permille.min(1000), Ordering::Relaxed);
   }
}

fn wide(text: &str) -> Vec<u16> {
   OsStr::new(text).encode_wide().chain([0]).collect()
}

fn apply_dwm_style(hwnd: Handle) {
   type DwmSet = unsafe extern "system" fn(Handle, u32, *const c_void, u32) -> i32;
   let dll = wide("dwmapi.dll");
   // SAFETY: loading a standard Windows system DLL with a NUL-terminated name.
   let module = unsafe { LoadLibraryW(dll.as_ptr()) };
   if module.is_null() {
      return;
   }
   // SAFETY: querying the documented `DwmSetWindowAttribute` export.
   let sym = unsafe { GetProcAddress(module, c"DwmSetWindowAttribute".as_ptr().cast()) };
   if sym.is_null() {
      return;
   }
   // SAFETY: signature matches `DwmSetWindowAttribute`.
   let set_attr: DwmSet = unsafe { std::mem::transmute(sym) };
   let corner = DWMWCP_ROUND;
   let border = COL_BORDER;
   // SAFETY: `hwnd` is live and each pointer refers to a 4-byte `u32`.
   unsafe {
      let _ = set_attr(
         hwnd,
         DWMWA_WINDOW_CORNER_PREFERENCE,
         ptr::from_ref(&corner).cast(),
         4,
      );
      let _ = set_attr(hwnd, DWMWA_BORDER_COLOR, ptr::from_ref(&border).cast(), 4);
   }
}

unsafe fn paint(hwnd: Handle, state: &State) {
   let mut ps = PaintStruct {
      hdc:          ptr::null_mut(),
      f_erase:      0,
      rc_paint:     Rect { left: 0, top: 0, right: 0, bottom: 0 },
      f_restore:    0,
      f_inc_update: 0,
      rgb_reserved: [0; 32],
   };
   // SAFETY: `hwnd` is receiving `WM_PAINT` and `EndPaint` pairs with this call.
   let screen_dc = unsafe { BeginPaint(hwnd, &raw mut ps) };
   if screen_dc.is_null() {
      return;
   }

   // SAFETY: offscreen buffer created from `screen_dc`, released before returning.
   unsafe {
      let dc = CreateCompatibleDC(screen_dc);
      let bmp = CreateCompatibleBitmap(screen_dc, WIDTH, HEIGHT);
      let old_bmp = SelectObject(dc, bmp);

      let bg_brush = CreateSolidBrush(COL_BG);
      let full = Rect { left: 0, top: 0, right: WIDTH, bottom: HEIGHT };
      FillRect(dc, &raw const full, bg_brush);

      let border_pen = CreatePen(PS_SOLID, 1, COL_BORDER);
      let old_pen = SelectObject(dc, border_pen);
      let old_brush = SelectObject(dc, bg_brush);
      RoundRect(dc, 0, 0, WIDTH, HEIGHT, 12, 12);

      let null_pen = CreatePen(PS_NULL, 0, 0);
      let emerald_brush = CreateSolidBrush(COL_EMERALD);
      SelectObject(dc, null_pen);
      SelectObject(dc, emerald_brush);
      Ellipse(dc, 22, 27, 32, 37);

      let track_brush = CreateSolidBrush(COL_TRACK);
      SelectObject(dc, track_brush);
      RoundRect(dc, 22, 74, WIDTH - 22, 81, 6, 6);

      let track_w = WIDTH - 44;
      let pct = i32::try_from(state.permille.load(Ordering::Relaxed)).unwrap_or(1000);
      SelectObject(dc, emerald_brush);
      if pct <= 0 {
         let tick = i32::try_from(state.tick.load(Ordering::Relaxed) % 48).unwrap_or(0);
         let bar_w = 84;
         let offset = ((track_w - bar_w) * tick) / 47;
         RoundRect(dc, 22 + offset, 74, 22 + offset + bar_w, 81, 6, 6);
      } else {
         let fill_w = ((track_w * pct) / 1000).clamp(12, track_w);
         RoundRect(dc, 22, 74, 22 + fill_w, 81, 6, 6);
      }

      SetBkMode(dc, TRANSPARENT);
      let face = wide("Segoe UI");
      let title_font =
         CreateFontW(-16, 0, 0, 0, 600, 0, 0, 0, 0, 0, 0, CLEARTYPE_QUALITY, 0, face.as_ptr());
      let old_font = SelectObject(dc, title_font);
      SetTextColor(dc, COL_TEXT);
      let title = wide("Updating Eucord");
      let mut title_rc = Rect { left: 40, top: 20, right: WIDTH - 22, bottom: 44 };
      DrawTextW(
         dc,
         title.as_ptr(),
         -1,
         &raw mut title_rc,
         DT_LEFT | DT_VCENTER | DT_SINGLELINE,
      );

      let sub_font =
         CreateFontW(-12, 0, 0, 0, 400, 0, 0, 0, 0, 0, 0, CLEARTYPE_QUALITY, 0, face.as_ptr());
      SelectObject(dc, sub_font);
      SetTextColor(dc, COL_MUTED);
      let sub_text = state
         .subtitle
         .lock()
         .unwrap_or_else(PoisonError::into_inner)
         .clone();
      let sub = wide(&sub_text);
      let mut sub_rc = Rect { left: 22, top: 47, right: WIDTH - 22, bottom: 65 };
      DrawTextW(
         dc,
         sub.as_ptr(),
         -1,
         &raw mut sub_rc,
         DT_LEFT | DT_VCENTER | DT_SINGLELINE | DT_END_ELLIPSIS,
      );

      BitBlt(screen_dc, 0, 0, WIDTH, HEIGHT, dc, 0, 0, SRCCOPY);

      SelectObject(dc, old_font);
      SelectObject(dc, old_pen);
      SelectObject(dc, old_brush);
      SelectObject(dc, old_bmp);
      DeleteObject(title_font);
      DeleteObject(sub_font);
      DeleteObject(track_brush);
      DeleteObject(emerald_brush);
      DeleteObject(null_pen);
      DeleteObject(border_pen);
      DeleteObject(bg_brush);
      DeleteObject(bmp);
      DeleteDC(dc);
      EndPaint(hwnd, &raw const ps);
   }
}

unsafe extern "system" fn wnd_proc(hwnd: Handle, msg: u32, w_param: usize, l_param: isize) -> isize {
   match msg {
      WM_NCCREATE => {
         if l_param != 0 {
            // SAFETY: `CREATESTRUCTW`'s first field is `lpCreateParams`, passed as `&State`.
            let state_ptr = unsafe { *(l_param as *const isize) };
            // SAFETY: stores the scoped `State` pointer for the lifetime of `hwnd`.
            unsafe { SetWindowLongPtrW(hwnd, GWLP_USERDATA, state_ptr) };
         }
         // SAFETY: standard Win32 forwarding.
         unsafe { DefWindowProcW(hwnd, msg, w_param, l_param) }
      },
      WM_ERASEBKGND => 1,
      WM_PAINT => {
         // SAFETY: reads pointer stored in `WM_NCCREATE`, alive until `DestroyWindow` finishes.
         let raw = unsafe { GetWindowLongPtrW(hwnd, GWLP_USERDATA) } as *const State;
         if let Some(state) = unsafe { raw.as_ref() } {
            // SAFETY: `hwnd` is live and inside `WM_PAINT`.
            unsafe { paint(hwnd, state) };
            return 0;
         }
         // SAFETY: standard Win32 forwarding.
         unsafe { DefWindowProcW(hwnd, msg, w_param, l_param) }
      },
      WM_TIMER => {
         // SAFETY: reads pointer stored in `WM_NCCREATE`.
         let raw = unsafe { GetWindowLongPtrW(hwnd, GWLP_USERDATA) } as *const State;
         if let Some(state) = unsafe { raw.as_ref() } {
            if state.done.load(Ordering::Acquire) {
               // SAFETY: closes the window once the worker marks `done`.
               unsafe { DestroyWindow(hwnd) };
               return 0;
            }
            state.tick.fetch_add(1, Ordering::Relaxed);
            // SAFETY: queues a flicker-free repaint.
            unsafe { InvalidateRect(hwnd, ptr::null(), 0) };
         }
         0
      },
      WM_DESTROY => {
         // SAFETY: cleans up timer and ends the modal message loop.
         unsafe {
            KillTimer(hwnd, TIMER_ID);
            PostQuitMessage(0);
         }
         0
      },
      // SAFETY: standard Win32 forwarding.
      _ => unsafe { DefWindowProcW(hwnd, msg, w_param, l_param) },
   }
}

/// Runs `work` on a background thread while showing one minimalist dark splash
/// window, falling back to silent execution if the window cannot be created.
pub fn run<T: Send>(initial_subtitle: &str, work: impl FnOnce(&State) -> T + Send) -> T {
   let state = State {
      subtitle: Mutex::new(initial_subtitle.to_owned()),
      permille: AtomicU32::new(0),
      tick:     AtomicU32::new(0),
      done:     AtomicBool::new(false),
   };
   thread::scope(|scope| {
      let state_ref = &state;
      let worker = scope.spawn(move || {
         let result = work(state_ref);
         state_ref.done.store(true, Ordering::Release);
         result
      });

      let class_name = wide("EucordUpdateSplash");
      let title = wide("Eucord");
      // SAFETY: null retrieves the current executable's instance handle.
      let instance = unsafe { GetModuleHandleW(ptr::null()) };
      let wc = WndClassExW {
         cb_size:         u32::try_from(size_of::<WndClassExW>()).unwrap_or(0),
         style:           0,
         lpfn_wnd_proc:   wnd_proc,
         cb_cls_extra:    0,
         cb_wnd_extra:    0,
         h_instance:      instance,
         h_icon:          ptr::null_mut(),
         h_cursor:        ptr::null_mut(),
         hbr_background:  ptr::null_mut(),
         lpsz_menu_name:  ptr::null(),
         lpsz_class_name: class_name.as_ptr(),
         h_icon_sm:       ptr::null_mut(),
      };
      // SAFETY: `wc` and `class_name` stay alive past `UnregisterClassW`.
      let registered = unsafe { RegisterClassExW(&raw const wc) };
      if registered != 0 {
         // SAFETY: standard metric queries for primary screen dimensions.
         let (sw, sh) = unsafe { (GetSystemMetrics(SM_CXSCREEN), GetSystemMetrics(SM_CYSCREEN)) };
         let x = ((sw - WIDTH) / 2).max(0);
         let y = ((sh - HEIGHT) / 2).max(0);
         // SAFETY: `state_ref` outlives the message loop and window destruction.
         let hwnd = unsafe {
            CreateWindowExW(
               WS_EX_TOPMOST | WS_EX_TOOLWINDOW,
               class_name.as_ptr(),
               title.as_ptr(),
               WS_POPUP,
               x,
               y,
               WIDTH,
               HEIGHT,
               ptr::null_mut(),
               ptr::null_mut(),
               instance,
               ptr::from_ref(state_ref).cast(),
            )
         };
         if !hwnd.is_null() {
            apply_dwm_style(hwnd);
            // SAFETY: `hwnd` is live on this thread.
            unsafe {
               ShowWindow(hwnd, SW_SHOW);
               UpdateWindow(hwnd);
               SetTimer(hwnd, TIMER_ID, 40, ptr::null());
            }
            let mut msg = Msg {
               hwnd:    ptr::null_mut(),
               message: 0,
               w_param: 0,
               l_param: 0,
               time:    0,
               pt_x:    0,
               pt_y:    0,
            };
            // SAFETY: pumps messages for this thread until `PostQuitMessage`.
            while unsafe { GetMessageW(&raw mut msg, ptr::null_mut(), 0, 0) } > 0 {
               unsafe { DispatchMessageW(&raw const msg) };
            }
         }
         // SAFETY: `hwnd` has been destroyed before unregistering the class.
         unsafe { UnregisterClassW(class_name.as_ptr(), instance) };
      }

      worker.join().unwrap_or_else(|_| std::process::exit(1))
   })
}
