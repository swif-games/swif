//! WebView2, on Windows.

use std::{
    sync::{atomic::Ordering, mpsc},
    time::Duration,
};

use tauri::{AppHandle, Manager, Url, UserAttentionType, WebviewWindow, WebviewWindowBuilder, Wry};
use webview2_com::{
    Microsoft::Web::WebView2::Win32::{
        ICoreWebView2NavigationCompletedEventArgs2, ICoreWebView2_24, COREWEBVIEW2_PERMISSION_KIND,
        COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS, COREWEBVIEW2_PERMISSION_STATE_ALLOW, COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED,
        COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED,
    },
    CallDevToolsProtocolMethodCompletedHandler, NavigationCompletedEventHandler, NewWindowRequestedEventHandler,
    NotificationReceivedEventHandler, PermissionRequestedEventHandler,
};
use windows::core::{Interface, HSTRING, PWSTR};

use crate::{
    site::{self, Go},
    window::{browse, open, Shell, MAIN},
};

/// WebView2 only asks where the window itself may go, never the frames inside the page.
pub const ASKS_FOR_FRAMES: bool = false;

pub fn dress<'a>(builder: WebviewWindowBuilder<'a, Wry, AppHandle>, _: &AppHandle) -> WebviewWindowBuilder<'a, Wry, AppHandle> {
    builder
}

pub fn wire(window: &WebviewWindow, app: &AppHandle) -> tauri::Result<()> {
    let app = app.clone();
    window.with_webview(move |webview| {
        // Without these two the app still works, it just can't show its own offline page or open links.
        let _ = unsafe { listen(&webview.controller(), app.clone()) };
        // Older engines can't tell us about notifications. They still show them.
        let _ = unsafe { notify(&webview.controller(), app) };
    })
}

/// Whether anybody has clicked or typed in the page, or in a friend's app inside it.
pub fn touched(app: &AppHandle) -> bool {
    let Some(window) = app.get_webview_window(MAIN) else { return true };
    let (tell, told) = mpsc::channel();
    let asked = window.with_webview(move |webview| {
        // Tauri's own eval() counts as a click, so it would always say yes.
        let question = r#"{"expression":"navigator.userActivation.hasBeenActive","userGesture":false}"#;
        let answered = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(move |_, answer| {
            let _ = tell.send(answer);
            Ok(())
        }));
        unsafe {
            if let Ok(page) = webview.controller().CoreWebView2() {
                let _ = page.CallDevToolsProtocolMethod(&HSTRING::from("Runtime.evaluate"), &HSTRING::from(question), &answered);
            }
        }
    });
    let answer = asked.ok().and_then(|_| told.recv_timeout(Duration::from_secs(3)).ok());
    !answer.is_some_and(|answer| answer.contains(r#""value":false"#))
}

/// What the browser engine normally sends, plus our name at the end.
pub fn user_agent(app: &AppHandle) -> Option<String> {
    let engine = tauri::webview_version().ok()?;
    let major = engine.split('.').next()?;
    let version = &app.package_info().version;
    Some(format!("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/{major}.0.0.0 Safari/537.36 Edg/{major}.0.0.0 SWIFDesktop/{version}"))
}

/// swif itself may show notifications without asking, and the ones that need somebody make the taskbar button blink.
/// A friend's app is another website in a frame, so none of this is for it.
unsafe fn notify(
    controller: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller,
    app: AppHandle,
) -> windows::core::Result<()> {
    let webview = controller.CoreWebView2()?;
    let ours = {
        let app = app.clone();
        move |address: PWSTR| {
            Url::parse(&webview2_com::take_pwstr(address)).is_ok_and(|url| site::sort(&url, &app.state::<Shell>().home) == Go::Site)
        }
    };
    let mut token = 0;
    webview.add_PermissionRequested(
        &PermissionRequestedEventHandler::create(Box::new({
            let ours = ours.clone();
            move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let mut kind = COREWEBVIEW2_PERMISSION_KIND::default();
                args.PermissionKind(&mut kind)?;
                let mut address = PWSTR::null();
                args.Uri(&mut address)?;
                if ours(address) && kind == COREWEBVIEW2_PERMISSION_KIND_NOTIFICATIONS {
                    args.SetState(COREWEBVIEW2_PERMISSION_STATE_ALLOW)?;
                }
                Ok(())
            }
        })),
        &mut token,
    )?;
    webview.cast::<ICoreWebView2_24>()?.add_NotificationReceived(
        &NotificationReceivedEventHandler::create(Box::new(move |_, args| {
            let Some(args) = args else { return Ok(()) };
            let mut address = PWSTR::null();
            args.SenderOrigin(&mut address)?;
            let mut tag = PWSTR::null();
            args.Notification()?.Tag(&mut tag)?;
            // "fyi" ones are only news, like a friend sharing something. The rest need this person to do something.
            if ours(address) && !webview2_com::take_pwstr(tag).starts_with("fyi ") {
                if let Some(window) = app.get_webview_window(MAIN) {
                    // Blinks until they look. Does nothing when the window is already in front.
                    let _ = window.request_user_attention(Some(UserAttentionType::Critical));
                }
            }
            Ok(())
        })),
        &mut token,
    )?;
    Ok(())
}

unsafe fn listen(
    controller: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller,
    app: AppHandle,
) -> windows::core::Result<()> {
    let webview = controller.CoreWebView2()?;
    // A plain dark page instead of the browser's own error page.
    webview.Settings()?.SetIsBuiltInErrorPageEnabled(false)?;
    let mut token = 0;

    // New tabs and pop-ups go to the person's own browser, but only when they clicked something:
    // a friend's app must not be able to fill their screen with tabs.
    webview.add_NewWindowRequested(
        &NewWindowRequestedEventHandler::create(Box::new(|_, args| {
            let Some(args) = args else { return Ok(()) };
            args.SetHandled(true)?;
            let mut clicked = false.into();
            args.IsUserInitiated(&mut clicked)?;
            let mut address = PWSTR::null();
            args.Uri(&mut address)?;
            let address = webview2_com::take_pwstr(address);
            if let Some(url) = Url::parse(&address).ok().filter(|u| matches!(u.scheme(), "http" | "https")) {
                if clicked.as_bool() {
                    browse(&url);
                }
            }
            Ok(())
        })),
        &mut token,
    )?;

    webview.add_NavigationCompleted(
        &NavigationCompletedEventHandler::create(Box::new(move |webview, args| {
            let (Some(webview), Some(args)) = (webview, args) else { return Ok(()) };
            let mut address = PWSTR::null();
            webview.Source(&mut address)?;
            let shell = app.state::<Shell>();
            let on_site = Url::parse(&webview2_com::take_pwstr(address))
                .is_ok_and(|url| site::sort(&url, &shell.home) == Go::Site);

            let mut worked = false.into();
            args.IsSuccess(&mut worked)?;
            let mut error = Default::default();
            args.WebErrorStatus(&mut error)?;
            let mut status = 0;
            if let Ok(args) = args.cast::<ICoreWebView2NavigationCompletedEventArgs2>() {
                args.HttpStatusCode(&mut status)?;
            }

            // Links we sent to the browser come back as "canceled", and downloads as "aborted".
            let never_left = error == COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED
                || (error == COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED && shell.opened() > 0);
            if site::is_down(status) || (status == 0 && !worked.as_bool() && !never_left) {
                shell.offline.store(true, Ordering::Relaxed);
                let app = app.clone();
                tauri::async_runtime::spawn(async move { open(&app, Url::parse(site::OFFLINE_PAGE).expect("a fixed address")) });
            } else if on_site && !never_left {
                shell.offline.store(false, Ordering::Relaxed);
                shell.opened.fetch_add(1, Ordering::Relaxed);
            }
            Ok(())
        })),
        &mut token,
    )?;
    Ok(())
}

/// Never needed here: frames can't ask.
pub fn if_ours(_: &AppHandle, _: impl Fn(&AppHandle, &str) + Send + 'static) {}
