//! `phoenix.fetch` and `phoenix.discord`.

use std::sync::{
   Arc,
   atomic::{
      AtomicBool,
      Ordering,
   },
};

use base64::Engine as _;
use rquickjs::{
   Ctx,
   Exception,
   Function,
   Object,
   Value,
   function::Opt,
};

use crate::{
   discord,
   fetch,
   js::{
      background::{
         Settlement,
         in_background,
      },
      intercept::add_discord_hooks,
      state,
   },
   permissions::{
      Permission,
      Permissions,
   },
   store,
};

/// `{status, ok, byteLength, text(), json(), base64(), dataUrl(), header()}`,
/// a subset of the web's `Response` plus binary helpers for media plugins.
pub fn response_object<'js>(
   ctx: &Ctx<'js>,
   response: &fetch::Response,
) -> rquickjs::Result<Object<'js>> {
   let object = Object::new(ctx.clone())?;
   object.set("status", response.status)?;
   object.set("ok", (200..300).contains(&response.status))?;
   object.set("byteLength", response.body.len())?;

   let body: Arc<[u8]> = Arc::from(response.body.as_slice());
   let headers: Arc<[(String, String)]> = Arc::from(response.headers.as_slice());
   let content_type = response
      .headers
      .iter()
      .find(|(name, _)| name.eq_ignore_ascii_case("content-type"))
      .and_then(|(_, value)| value.split(';').next())
      .map(|mime| mime.trim().to_ascii_lowercase())
      .filter(|mime| !mime.is_empty());

   let text_body = Arc::clone(&body);
   object.set(
      "text",
      Function::new(ctx.clone(), move || {
         String::from_utf8_lossy(&text_body).into_owned()
      })?,
   )?;
   let json_body = Arc::clone(&body);
   object.set(
      "json",
      Function::new(ctx.clone(), move |ctx: Ctx<'js>| {
         ctx.json_parse(String::from_utf8_lossy(&json_body).into_owned())
      })?,
   )?;
   let b64_body = Arc::clone(&body);
   object.set(
      "base64",
      Function::new(ctx.clone(), move || {
         base64::engine::general_purpose::STANDARD.encode(&*b64_body)
      })?,
   )?;
   let data_body = Arc::clone(&body);
   object.set(
      "dataUrl",
      Function::new(ctx.clone(), move |fallback: Opt<String>| {
         let mime = content_type
            .as_deref()
            .or(fallback.0.as_deref())
            .filter(|mime| !mime.is_empty())
            .unwrap_or("application/octet-stream");
         let encoded = base64::engine::general_purpose::STANDARD.encode(&*data_body);
         format!("data:{mime};base64,{encoded}")
      })?,
   )?;
   object.set(
      "header",
      Function::new(ctx.clone(), move |name: String| {
         headers
            .iter()
            .find(|(key, _)| key.eq_ignore_ascii_case(&name))
            .map(|(_, value)| value.clone())
      })?,
   )?;
   Ok(object)
}

/// A fetch-style `{method, headers, body, redirect}`. A body that is not a
/// string is sent as JSON.
struct Init {
   method:          String,
   headers:         Vec<(String, String)>,
   body:            Option<Vec<u8>>,
   redirect_manual: bool,
}

impl Init {
   fn read<'js>(ctx: &Ctx<'js>, init: Option<Object<'js>>) -> rquickjs::Result<Self> {
      let mut out = Self {
         method:          "GET".to_owned(),
         headers:         Vec::new(),
         body:            None,
         redirect_manual: false,
      };
      let Some(init) = init else {
         return Ok(out);
      };
      if let Some(method) = init.get::<_, Option<String>>("method")? {
         out.method = method.to_ascii_uppercase();
      }
      if let Some(redirect) = init.get::<_, Option<String>>("redirect")? {
         out.redirect_manual = redirect.eq_ignore_ascii_case("manual");
      }
      if let Some(headers) = init.get::<_, Option<Object<'js>>>("headers")? {
         out.headers = headers
            .props::<String, String>()
            .collect::<rquickjs::Result<_>>()?;
      }
      out.set_body(ctx, init.get("body")?)?;
      Ok(out)
   }

   fn set_body<'js>(&mut self, ctx: &Ctx<'js>, body: Value<'js>) -> rquickjs::Result<()> {
      if body.is_undefined() || body.is_null() {
         return Ok(());
      }
      if let Some(text) = body.as_string() {
         self.body = Some(text.to_string()?.into_bytes());
         return Ok(());
      }
      if !self
         .headers
         .iter()
         .any(|(name, _)| name.eq_ignore_ascii_case("content-type"))
      {
         self
            .headers
            .push(("Content-Type".to_owned(), "application/json".to_owned()));
      }
      self.body = ctx
         .json_stringify(body)?
         .map(|json| json.to_string())
         .transpose()?
         .map(String::into_bytes);
      Ok(())
   }
}

/// Sends the request on its own thread, so neither the gateway nor the UI
/// waits on the network, and returns a promise that settles when it answers.
pub fn start_fetch<'js>(
   ctx: &Ctx<'js>,
   plugin: &str,
   permissions: Arc<Permissions>,
   url: String,
   init: Option<Object<'js>>,
) -> rquickjs::Result<rquickjs::Promise<'js>> {
   let Init {
      method,
      headers,
      body,
      redirect_manual,
   } = Init::read(ctx, init)?;
   let request = fetch::Request {
      url,
      method,
      headers,
      body,
      follow_redirects: false,
   };
   in_background(ctx, plugin, move || {
      let result = if redirect_manual {
         fetch::send(&request)
      } else {
         fetch::send_within(request, |url| permissions.fetch(url))
      };
      Settlement::Fetch(result)
   })
}

fn send<'js>(
   ctx: &Ctx<'js>,
   plugin: &str,
   permissions: &Permissions,
   path: String,
   init: Init,
) -> rquickjs::Result<rquickjs::Promise<'js>> {
   allow(ctx, permissions, &init.method, &path)?;
   in_background(ctx, plugin, move || {
      Settlement::Discord(discord::send(
         &init.method,
         &path,
         init.headers,
         init.body.unwrap_or_default(),
      ))
   })
}

fn allow(
   ctx: &Ctx<'_>,
   permissions: &Permissions,
   method: &str,
   path: &str,
) -> rquickjs::Result<()> {
   let needs = if method == "GET" {
      Permission::DiscordRead
   } else {
      Permission::DiscordWrite
   };
   if permissions.allows(needs) {
      return Ok(());
   }
   Err(Exception::throw_message(
      ctx,
      &format!("{method} {path}: add {needs} to the plugin's // @permissions line"),
   ))
}

/// Whether a `phoenix.discord.voice` call is still running.
static BUSY: AtomicBool = AtomicBool::new(false);

/// `phoenix.discord.voice(action)`, Discord's own mute, deafen and leave.
fn voice<'js>(
   ctx: &Ctx<'js>,
   plugin: &str,
   permissions: &Arc<Permissions>,
) -> rquickjs::Result<Function<'js>> {
   let granted = Arc::clone(permissions);
   let owner = plugin.to_owned();
   Function::new(ctx.clone(), move |ctx: Ctx<'js>, action: String| {
      allow(&ctx, &granted, "POST", "voice")?;
      let action = match action.as_str() {
         "toggleMute" => crate::VoiceAction::ToggleMute,
         "toggleDeafen" => crate::VoiceAction::ToggleDeafen,
         "leave" => crate::VoiceAction::Leave,
         _ => {
            return Err(Exception::throw_type(
               &ctx,
               "voice takes toggleMute, toggleDeafen or leave",
            ));
         },
      };
      // One call at a time, so a burst never holds a thread per call.
      if BUSY.swap(true, Ordering::Acquire) {
         return Err(Exception::throw_message(
            &ctx,
            "voice: the last call is still running",
         ));
      }
      in_background(&ctx, &owner, move || {
         let done = crate::platform()
            .ok_or(discord::DiscordError::NotStarted)
            .and_then(|platform| platform.voice(action));
         BUSY.store(false, Ordering::Release);
         Settlement::Unit(done)
      })
      .inspect_err(|_| BUSY.store(false, Ordering::Release))
   })
}

/// `phoenix.discord`, Discord's API on the app's own client and session.
///
/// It has `request(path, init)`, `get` and `delete(path, init)`, `post`, `put`
/// and `patch(path, body, init)`, and `onRequest(filter, handler)`.
pub fn discord_object<'js>(
   ctx: &Ctx<'js>,
   plugin: &str,
   permissions: &Arc<Permissions>,
) -> rquickjs::Result<Object<'js>> {
   let object = Object::new(ctx.clone())?;
   add_discord_hooks(ctx, plugin, &object, permissions)?;
   let granted = Arc::clone(permissions);
   let owner = plugin.to_owned();
   object.set(
      "authorize",
      Function::new(ctx.clone(), move |ctx: Ctx<'js>, options: Object<'js>| {
         allow(&ctx, &granted, "POST", "/oauth2/authorize")?;
         let client_id = options.get::<_, Option<String>>("clientId")?;
         let redirect_uri = options.get::<_, Option<String>>("redirectUri")?;
         let (Some(client_id), Some(redirect_uri)) = (client_id, redirect_uri) else {
            return Err(Exception::throw_type(
               &ctx,
               "authorize needs clientId and redirectUri",
            ));
         };
         let request = discord::Authorization {
            client_id,
            redirect_uri,
            scopes: options
               .get::<_, Option<Vec<String>>>("scopes")?
               .unwrap_or_else(|| vec!["identify".to_owned()]),
            response_type: options
               .get::<_, Option<String>>("responseType")?
               .unwrap_or_else(|| "code".to_owned()),
         };
         in_background(&ctx, &owner, move || {
            Settlement::Text(discord::authorize(&request))
         })
      })?,
   )?;
   object.set("voice", voice(ctx, plugin, permissions)?)?;
   let granted = Arc::clone(permissions);
   let owner = plugin.to_owned();
   object.set(
      "me",
      Function::new(ctx.clone(), move |ctx: Ctx<'js>| {
         allow(&ctx, &granted, "GET", "/users/@me")?;
         let files = state().files_dir();
         in_background(&ctx, &owner, move || {
            Settlement::Json(store::database(&files).and_then(|db| store::meta(&db, "me")))
         })
      })?,
   )?;
   let granted = Arc::clone(permissions);
   let owner = plugin.to_owned();
   object.set(
      "request",
      Function::new(
         ctx.clone(),
         move |ctx: Ctx<'js>, path: String, init: Opt<Object<'js>>| {
            send(&ctx, &owner, &granted, path, Init::read(&ctx, init.0)?)
         },
      )?,
   )?;
   for verb in ["GET", "DELETE"] {
      let granted = Arc::clone(permissions);
      let owner = plugin.to_owned();
      object.set(
         verb.to_ascii_lowercase(),
         Function::new(
            ctx.clone(),
            move |ctx: Ctx<'js>, path: String, init: Opt<Object<'js>>| {
               let mut init = Init::read(&ctx, init.0)?;
               verb.clone_into(&mut init.method);
               send(&ctx, &owner, &granted, path, init)
            },
         )?,
      )?;
   }
   for verb in ["POST", "PUT", "PATCH"] {
      let granted = Arc::clone(permissions);
      let owner = plugin.to_owned();
      object.set(
         verb.to_ascii_lowercase(),
         Function::new(
            ctx.clone(),
            move |ctx: Ctx<'js>, path: String, body: Opt<Value<'js>>, init: Opt<Object<'js>>| {
               let mut init = Init::read(&ctx, init.0)?;
               verb.clone_into(&mut init.method);
               if let Some(body) = body.0 {
                  init.set_body(&ctx, body)?;
               }
               send(&ctx, &owner, &granted, path, init)
            },
         )?,
      )?;
   }
   Ok(object)
}

#[cfg(test)]
mod tests {
   use rquickjs::{
      Context,
      Runtime,
   };

   use super::*;

   #[test]
   fn response_object_exposes_binary_and_header_helpers() {
      let runtime = Runtime::new().expect("QuickJS runtime");
      let context = Context::full(&runtime).expect("QuickJS context");
      context.with(|ctx| {
         let response = fetch::Response {
            status:  200,
            headers: vec![
               ("Content-Type".to_owned(), "image/png; charset=binary".to_owned()),
               ("Location".to_owned(), "https://example.com/target".to_owned()),
            ],
            body:    vec![0x89, b'P', b'N', b'G'],
         };
         let object = response_object(&ctx, &response).expect("response object");
         ctx.globals().set("res", object).expect("set global");
         let result: String = ctx
            .eval(
               r#"
               [
                  res.status,
                  res.ok,
                  res.byteLength,
                  res.header("content-type"),
                  res.header("LOCATION"),
                  res.header("missing") === undefined ? "none" : "set",
                  res.base64(),
                  res.dataUrl("image/jpeg")
               ].join("|")
               "#,
            )
            .expect("eval");
         assert_eq!(
            result,
            "200|true|4|image/png; charset=binary|https://example.com/target|none|iVBORw==|data:image/png;base64,iVBORw=="
         );
      });
   }
}
