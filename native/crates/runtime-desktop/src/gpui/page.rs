//! The Eucord page shell: the content column, the hero card, the tab bar,
//! and the toolbar shared by the plugins and catalog tabs.

use std::{
   collections::HashSet,
   ffi::c_void,
};

use phoenix_runtime::PluginInfo;

use super::{
   Action,
   BtnSize,
   BtnVariant,
   Builder,
   RELEASE,
   RawAnyElement,
   RawDiv,
   SELECT_FN_VTBL,
   Tab,
   UiState,
   W_FULL,
   catalog,
   chrome::{
      self,
      Theme,
   },
   general,
   gpui_px,
   image_any,
   native_select,
   plugins,
   register_action,
   themes,
};
use crate::modal::PageField;

const LOGO_URL: &str = "https://raw.githubusercontent.com/dusgunv/Eucord/main/assets/logo.png";
const EMERALD_BORDER: [f32; 4] = [0.41, 0.52, 0.56, 0.42];

/// Draws the whole page into `sret`, centred in Discord's settings pane.
pub(super) fn render(
   b: &Builder,
   ui: &UiState,
   all: &[PluginInfo],
   sret: *mut RawAnyElement,
   window: *mut c_void,
   app: *mut c_void,
) {
   const ALIGN_CENTER: u8 = 4;
   let mut page = b.v_stack(0.0);
   b.style_div(&mut page, |s| {
      s.length(s.at.size[0], W_FULL);
      s.set(s.at.align_items, ALIGN_CENTER);
   });
   let mut column = b.v_stack(14.0);
   b.style_div(&mut column, |s| {
      s.length(s.at.size[0], W_FULL);
      s.length(s.at.max_size[0], gpui_px(chrome::CONTENT_WIDTH));
   });

   column = b.push_div(column, hero(b, all));
   if let Some(reason) = crate::safe_mode::reason() {
      let desc = match reason {
         crate::safe_mode::Reason::Asked => "All plugins are disabled for this session.",
         crate::safe_mode::Reason::Unclean => {
            "Discord closed or froze twice in a row. Plugins are off for this session. Disable \
             them permanently if a plugin is causing crashes."
         },
      };
      let mut card = b.card(10.0, 16.0, 10.0, 0.30);
      card = b.push_div(
         card,
         b.action_row(
            "eucord-safe-mode-card",
            "Safe Mode Active",
            desc,
            "Disable All Permanently",
            BtnVariant::Critical,
            BtnSize::Medium,
            Action::SetAllPlugins(false),
         ),
      );
      column = b.push_div(column, card);
   }
   if let Some(plugin) = super::restart_required() {
      let shown = super::tr::plugin_title(&plugin);
      let mut card = b.card(10.0, 16.0, 10.0, 0.30);
      card = b.push_div(
         card,
         b.action_row(
            "eucord-restart-required",
            "Restart Required",
            &format!("{shown} was updated. Restart Discord to apply changes."),
            "Restart Discord",
            BtnVariant::Primary,
            BtnSize::Medium,
            Action::RestartSunbird,
         ),
      );
      column = b.push_div(column, card);
   }
   if !crate::settings::has_sidebar_pages() {
      column = b.push_div(column, tabs(b, ui));
      column = b.push_div(column, b.divider());
   }

   column = match ui.tab {
      Tab::Plugins => {
         let search = crate::modal::search_field(app, window);
         plugins::render_tab(b, column, all, ui, search)
      },
      Tab::Catalog => {
         let search = crate::modal::search_field(app, window);
         let installed: HashSet<String> = all.iter().map(|plugin| plugin.name.clone()).collect();
         catalog::render_tab(b, column, &installed, ui, search)
      },
      Tab::Themes => themes::render_tab(b, column),
      Tab::General => general::render_tab(b, column),
      Tab::Updater => b.push_div(column, general::updater_card(b)),
   };

   page = b.push_div(page, column);
   b.write_any(page, sret);
}

/// The compact brand header shown above every tab.
fn hero(b: &Builder, all: &[PluginInfo]) -> RawDiv {
   let total = all.len();
   let enabled = all.iter().filter(|plugin| plugin.state.is_on()).count();
   let counts = if total == 0 {
      format!("v{RELEASE} · No plugins installed")
   } else {
      format!("v{RELEASE} · {enabled}/{total} plugins enabled")
   };

   let mut hero = b.card(10.0, 18.0, 12.0, 0.28);
   b.style_div(&mut hero, |s| {
      s.solid_background(Theme::alpha(b.theme.text, 0.03));
      s.hsla(s.at.border_color, EMERALD_BORDER);
   });
   let mut top = b.h_row(16.0, true);
   let mut brand = b.h_row(14.0, false);
   if let Some(mut logo) = image_any(LOGO_URL, 42.0, 42.0, 10.0) {
      let mut frame = b.raw_div();
      b.style_div(&mut frame, |s| {
         s.length(s.at.size[0], gpui_px(42.0));
         s.length(s.at.size[1], gpui_px(42.0));
         s.float(s.at.flex_shrink, 0.0);
      });
      if b.push_any(&mut frame, &mut logo) {
         brand = b.push_div(brand, frame);
      }
   }
   let mut names = b.v_stack(3.0);
   match (
      b.text_line_weighted("Eucord", b.theme.text, 22.0, Some(600.0)),
      b.text_line(&counts, b.theme.muted, 13.0),
   ) {
      (Some(title), Some(sub)) => {
         names = b.push_div(names, title);
         names = b.push_div(names, sub);
      },
      _ => names = b.push_div(names, b.text_block("Eucord", &counts)),
   }
   brand = b.push_div(brand, names);
   top = b.push_div(top, brand);

   let mut actions = b.h_row(8.0, false);
   actions = b.push_button(
      actions,
      "sunbird-header-reload",
      "Reload Plugins",
      BtnVariant::Secondary,
      BtnSize::Medium,
      Action::ReloadAll,
   );
   top = b.push_div(top, actions);
   hero = b.push_div(hero, top);

   // Only actionable status chips appear here; optional hook misses stay in logs
   // and under General -> Developer.
   let mut chips = b.h_row(8.0, false);
   let mut shown = false;
   if crate::safe_mode::reason().is_some()
      && let Some(chip) = b.chip("Safe mode: plugins disabled", b.theme.danger, 0.16)
   {
      chips = b.push_div(chips, chip);
      shown = true;
   }
   if let Some(version) = crate::eucord_update::available()
      && let Some(chip) = b.chip(&format!("Update available · v{version}"), b.theme.positive, 0.16)
   {
      chips = b.push_div(chips, chip);
      shown = true;
   }
   if super::restart_required().is_some()
      && let Some(chip) = b.chip("Restart required", b.theme.positive, 0.20)
   {
      chips = b.push_div(chips, chip);
      shown = true;
   }
   if !shown {
      return hero;
   }
   b.push_div(hero, chips)
}

/// The tab row shown when the native sidebar cannot host Sunbird's pages.
fn tabs(b: &Builder, ui: &UiState) -> RawDiv {
   let mut bar = b.h_row(8.0, false);
   for tab in Tab::ALL.into_iter().filter(|tab| tab.shown()) {
      let variant = if ui.tab == tab {
         BtnVariant::Primary
      } else {
         BtnVariant::Secondary
      };
      bar = b.push_button(
         bar,
         tab.id(),
         tab.title(),
         variant,
         BtnSize::Small,
         Action::SetTab(tab),
      );
   }
   bar
}

/// A dropdown above the grid: its label, whether its menu shows, and each
/// option with whether it is the chosen one.
pub(super) struct Dropdown {
   pub(super) label:   &'static str,
   pub(super) open:    bool,
   pub(super) toggle:  Action,
   pub(super) options: Vec<(&'static str, bool, Action)>,
}

/// The toolbar: search, then the filter picker with `actions` beside it.
/// Returns what the search box holds.
pub(super) fn toolbar(
   b: &Builder,
   root: RawDiv,
   search: Option<PageField>,
   dropdown: &Dropdown,
   actions: RawDiv,
) -> (RawDiv, String) {
   let mut bar = b.card(10.0, 12.0, 10.0, 0.22);
   let mut query = String::new();
   if let Some(mut field) = search {
      let mut wrap = b.raw_div();
      b.style_div(&mut wrap, |s| s.length(s.at.size[0], W_FULL));
      if b.push_any(&mut wrap, &mut field.element) {
         bar = b.push_div(bar, wrap);
         query = field.text;
      }
   }

   let mut row = b.h_row(10.0, true);
   // Discord's own select, where this build has one.
   let mut native = false;
   let names: Vec<&str> = dropdown.options.iter().map(|&(label, ..)| label).collect();
   let chosen = dropdown.options.iter().position(|&(_, chosen, _)| chosen);
   let choose = register_action(Action::Choose(
      dropdown
         .options
         .iter()
         .map(|(.., action)| action.clone())
         .collect(),
   ));
   let id = match dropdown.toggle {
      Action::ToggleCatalogFilterMenu => "sunbird-catalog-filter",
      _ => "sunbird-plugin-filter",
   };
   if b.sym.div_push_any.is_some()
      && let Some(mut select) = native_select(id, &names, chosen, &raw const SELECT_FN_VTBL, choose)
   {
      let mut wrap = b.raw_div();
      b.style_div(&mut wrap, |s| s.length(s.at.size[0], gpui_px(190.0)));
      if b.push_any(&mut wrap, &mut select) {
         row = b.push_div(row, wrap);
         native = true;
      }
   }
   let menu = if native {
      None
   } else {
      let labels: Vec<(&str, bool)> = dropdown
         .options
         .iter()
         .map(|&(label, chosen, _)| (label, chosen))
         .collect();
      let (mut picker, picker_menu) =
         b.dropdown(dropdown.label, dropdown.open, &labels, false, |div, at| {
            let action = at.map_or_else(
               || dropdown.toggle.clone(),
               |at| dropdown.options[at].2.clone(),
            );
            b.clickable(div, action)
         });
      b.style_div(&mut picker, |s| s.length(s.at.size[0], gpui_px(190.0)));
      row = b.push_div(row, picker);
      picker_menu
   };
   row = b.push_div(row, actions);
   bar = b.push_div(bar, row);

   if let Some(mut menu) = menu {
      b.style_div(&mut menu, |s| s.length(s.at.size[0], gpui_px(190.0)));
      bar = b.push_div(bar, menu);
   }
   (b.push_div(root, bar), query)
}
