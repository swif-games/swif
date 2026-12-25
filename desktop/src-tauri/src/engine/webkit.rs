//! WebKit, on Linux and Mac.

use std::{path::PathBuf, sync::atomic::Ordering, time::Duration};

use tauri::{
    webview::{DownloadEvent, NewWindowResponse, PageLoadEvent, PermissionKind, PermissionResponse},
    AppHandle, Manager, Url, WebviewWindow, WebviewWindowBuilder, Wry,
};

use crate::{
    site::{self, Go},
    window::{browse, open, Shell, MAIN},
};

/// WebKit asks where every frame may go, and doesn't say whether it's a frame.
pub const ASKS_FOR_FRAMES: bool = true;

const LONG_ENOUGH: Duration = Duration::from_secs(20);

pub fn dress<'a>(builder: WebviewWindowBuilder<'a, Wry, AppHandle>, app: &AppHandle) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    let shell = app.clone();
    builder
        // New tabs and pop-ups go to the person's own browser. WebKit only lets one through when they clicked something, see `wire`.
        .on_new_window(|url, _| {
            if matches!(url.scheme(), "http" | "https") {
                browse(&url);
            }
            NewWindowResponse::Deny
        })
        // Only about the window itself, never a frame.
        .on_page_load(move |_, page| arrived(&shell, page.event(), page.url()))
        .on_permission_request(|_, kind| match kind {
            // WebKit doesn't let a frame from another website ask for this one, so it's always swif.
            PermissionKind::Notifications => PermissionResponse::Allow,
            _ => PermissionResponse::Default,
        })
        .on_download(|webview, event| {
            if let DownloadEvent::Requested { destination, .. } = event {
                let Ok(folder) = webview.path().download_dir() else { return false };
                let name = destination.file_name().map_or_else(|| "download".into(), PathBuf::from);
                *destination = free(&folder.join(name));
            }
            true
        })
}

/// The same name with a number, if there's a file there already.
fn free(at: &std::path::Path) -> PathBuf {
    let part = |p: Option<&std::ffi::OsStr>| p.unwrap_or_default().to_string_lossy().into_owned();
    let (stem, end) = (part(at.file_stem()), at.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default());
    (1..).map(|n| if n == 1 { at.to_path_buf() } else { at.with_file_name(format!("{stem} ({n}){end}")) }).find(|p| !p.exists()).expect("a free name")
}

pub fn wire(window: &WebviewWindow, app: &AppHandle) -> tauri::Result<()> {
    // WebKit on a Mac lets any page open windows by itself unless it's told not to. On Linux it already needs a click.
    #[cfg(target_os = "macos")]
    window.with_webview(|webview| unsafe {
        let view: &objc2_web_kit::WKWebView = &*webview.inner().cast();
        view.configuration().preferences().setJavaScriptCanOpenWindowsAutomatically(false);
    })?;
    let _ = window;
    check(app);
    Ok(())
}

fn arrived(app: &AppHandle, event: PageLoadEvent, url: &Url) {
    let shell = app.state::<Shell>();
    match (site::sort(url, &shell.home), event) {
        (Go::Site, PageLoadEvent::Started) => {
            *shell.wanted.lock().unwrap() = url.clone();
            shell.offline.store(false, Ordering::Relaxed);
            check(app);
        }
        (Go::Site, PageLoadEvent::Finished) => _ = shell.opened.fetch_add(1, Ordering::Relaxed),
        (Go::Browser, PageLoadEvent::Started) => {
            browse(url);
            back(app);
        }
        (Go::Offline | Go::TryAgain, _) | (_, PageLoadEvent::Finished) => {}
        (_, PageLoadEvent::Started) if url.as_str() == "about:blank" => {}
        _ => back(app),
    }
}

fn back(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move { open(&app, app.state::<Shell>().wanted()) });
}

/// WebKit doesn't say when a page couldn't be opened, so this asks the site itself.
fn check(app: &AppHandle) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Ok(client) = reqwest::Client::builder().timeout(LONG_ENOUGH).build() else { return };
        let shell = app.state::<Shell>();
        let answer = client.get(shell.home.clone()).send().await;
        if !answer.is_ok_and(|a| !site::is_down(a.status().as_u16().into())) && !shell.offline.swap(true, Ordering::Relaxed) {
            open(&app, Url::parse(site::OFFLINE_PAGE).expect("a fixed address"));
        }
    });
}

/// A friend's app could ask for `swif://update` too. Only swif's own page can leave this note, so only what it says counts.
pub fn if_ours(app: &AppHandle, then: impl Fn(&AppHandle, &str) + Send + 'static) {
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let Some(window) = app.get_webview_window(MAIN) else { return };
        let note = "(() => { const note = String(window.swifAsks ?? \"\"); delete window.swifAsks; return note; })()";
        let _ = window.eval_with_callback(note, move |answer| then(&app, answer.trim_matches('"')));
    });
}

/// It can't tell without looking like a click itself, so an update waits for the app to close, or for "Restart to update".
pub fn touched(_: &AppHandle) -> bool {
    true
}

/// What the browser engine normally sends, plus our name at the end.
pub fn user_agent(app: &AppHandle) -> Option<String> {
    let version = &app.package_info().version;
    let (computer, safari) = if cfg!(target_os = "macos") { ("Macintosh; Intel Mac OS X 10_15_7", "18.5") } else { ("X11; Linux x86_64", "18.5") };
    Some(format!("Mozilla/5.0 ({computer}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/{safari} Safari/605.1.15 SWIFDesktop/{version}"))
}
