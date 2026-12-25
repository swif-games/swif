//! The one window. It shows the live site, which gets no access to the app or the PC.

use std::{
    sync::{
        atomic::{AtomicBool, AtomicU32, Ordering},
        Mutex,
    },
    time::Duration,
};

use tauri::{window::Color, AppHandle, Manager, Theme, Url, WebviewUrl, WebviewWindowBuilder};
use crate::{
    engine,
    site::{self, Go},
    update,
};

pub const MAIN: &str = "main";

/// `--bg` in src/app.css.
const NIGHT: Color = Color(0x05, 0x08, 0x0e, 0xff);

const LOOK_AGAIN: Duration = Duration::from_secs(5);

pub struct Shell {
    pub home: Url,
    /// The last page of swif asked for, so a retry goes back to it.
    pub wanted: Mutex<Url>,
    /// The bundled page is up because the site can't be reached.
    pub offline: AtomicBool,
    /// How many pages of the site have opened.
    pub opened: AtomicU32,
}

impl Shell {
    pub fn new(home: Url, first: Url) -> Self {
        Self { home, wanted: Mutex::new(first), offline: AtomicBool::new(false), opened: AtomicU32::new(0) }
    }

    pub fn opened(&self) -> u32 {
        self.opened.load(Ordering::Relaxed)
    }

    pub fn wanted(&self) -> Url {
        self.wanted.lock().unwrap().clone()
    }
}

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    let first = app.state::<Shell>().wanted();
    let nav = app.clone();

    let mut builder = WebviewWindowBuilder::new(app, MAIN, WebviewUrl::External(first))
        .title("swif")
        .inner_size(1360.0, 860.0)
        .min_inner_size(900.0, 600.0)
        .center()
        .theme(Some(Theme::Dark))
        .background_color(NIGHT)
        .visible(false)
        // Otherwise files can't be dropped onto the page.
        .disable_drag_drop_handler()
        .on_navigation(move |url| navigating(&nav, url));
    if let Some(agent) = engine::user_agent(app) {
        builder = builder.user_agent(&agent);
    }
    let window = engine::dress(builder, app).build()?;
    engine::wire(&window, app)?;
    window.show()?;
    window.set_focus()?;

    keep_trying(app.clone());
    Ok(())
}

pub fn focus(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[cfg(target_os = "macos")]
pub fn put_away(app: &AppHandle) {
    let Some(window) = app.get_webview_window(MAIN) else { return };
    if !window.is_fullscreen().unwrap_or(false) {
        let _ = window.hide();
        return;
    }
    // Hidden while it fills the screen, it would leave a black one behind.
    let _ = window.set_fullscreen(false);
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(1)).await;
        let _ = window.hide();
    });
}

pub fn open(app: &AppHandle, url: Url) {
    if let Some(window) = app.get_webview_window(MAIN) {
        let _ = window.navigate(url);
    }
}

/// Opens somebody else's website in the person's own browser.
pub fn browse(url: &Url) {
    #[cfg(target_os = "linux")]
    crate::linux::browse(url);
    #[cfg(not(target_os = "linux"))]
    let _ = open::that_detached(url.as_str());
}

fn navigating(app: &AppHandle, url: &Url) -> bool {
    let shell = app.state::<Shell>();
    match site::sort(url, &shell.home) {
        Go::Site => {
            if !engine::ASKS_FOR_FRAMES {
                *shell.wanted.lock().unwrap() = url.clone();
            }
            true
        }
        // Going back in history must not land on "Can't reach swif" when it's reachable.
        Go::Offline => shell.offline.load(Ordering::Relaxed),
        // A friend's app is a frame with an address of its own. If it's the window itself, engine/webkit.rs sees it arrive there.
        Go::Browser if engine::ASKS_FOR_FRAMES => true,
        Go::Nowhere if engine::ASKS_FOR_FRAMES => matches!(url.scheme(), "about" | "blob" | "data"),
        Go::Show | Go::Update if engine::ASKS_FOR_FRAMES => {
            engine::if_ours(app, |app, what| match what {
                "show" => focus(app),
                "update" => update::now(app.clone()),
                _ => {}
            });
            false
        }
        Go::TryAgain => {
            let app = app.clone();
            tauri::async_runtime::spawn(async move { open(&app, app.state::<Shell>().wanted()) });
            false
        }
        Go::Browser => {
            browse(url);
            false
        }
        Go::Show => {
            focus(app);
            false
        }
        Go::Update => {
            update::now(app.clone());
            false
        }
        Go::Nowhere => false,
    }
}

/// While the bundled page is up, looks for the site and goes back as soon as it answers.
fn keep_trying(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let Ok(client) = reqwest::Client::builder().timeout(LOOK_AGAIN).build() else { return };
        loop {
            tokio::time::sleep(LOOK_AGAIN).await;
            let shell = app.state::<Shell>();
            if !shell.offline.load(Ordering::Relaxed) {
                continue;
            }
            let answer = client.get(shell.home.clone()).send().await;
            if answer.is_ok_and(|a| !site::is_down(a.status().as_u16().into())) && shell.offline.load(Ordering::Relaxed) {
                open(&app, shell.wanted());
            }
        }
    });
}

