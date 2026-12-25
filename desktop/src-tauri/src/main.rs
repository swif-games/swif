#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

#[cfg_attr(windows, path = "engine/windows.rs")]
#[cfg_attr(not(windows), path = "engine/webkit.rs")]
mod engine;
#[cfg(target_os = "linux")]
mod linux;
mod site;
mod tray;
mod update;
mod window;

use tauri::{RunEvent, Url};
use tauri_plugin_window_state::StateFlags;

/// The page a `swif://` link among the arguments points to.
fn linked(args: impl IntoIterator<Item = String>, home: &Url) -> Option<Url> {
    args.into_iter().skip(1).find_map(|arg| site::from_link(&arg, home))
}

fn main() {
    // Both the updater and our own check for the site need this, whichever comes first.
    #[allow(deprecated)] // the same one the updater picks
    let _ = rustls::crypto::ring::default_provider().install_default();

    let home = site::home();
    let first = linked(std::env::args(), &home).unwrap_or_else(|| home.clone());
    let shell = window::Shell::new(home.clone(), first);

    tauri::Builder::default()
        // Has to come first, so a second copy leaves before it does anything.
        .plugin(tauri_plugin_single_instance::init(move |app, args, _| {
            window::focus(app);
            if let Some(url) = linked(args, &home) {
                window::open(app, url);
            }
        }))
        .plugin(
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(shell)
        .manage(update::Updates::default())
        .setup(|app| {
            tray::build(app.handle())?;
            window::build(app.handle())?;
            #[cfg(target_os = "linux")]
            linux::settle(app.handle());
            if !cfg!(debug_assertions) {
                update::watch(app.handle().clone());
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("swif could not start")
        .run(|app, event| match event {
            RunEvent::Exit => update::install_waiting(app),
            // On a Mac the red button only puts the window away. The Dock brings it back.
            #[cfg(target_os = "macos")]
            RunEvent::WindowEvent { event: tauri::WindowEvent::CloseRequested { api, .. }, .. } => {
                api.prevent_close();
                window::put_away(app);
            }
            #[cfg(target_os = "macos")]
            RunEvent::Reopen { .. } => window::focus(app),
            // A Mac hands links over like this, not as arguments.
            #[cfg(target_os = "macos")]
            RunEvent::Opened { urls } => {
                window::focus(app);
                if let Some(url) = urls.iter().find_map(|url| site::from_link(url.as_str(), &site::home())) {
                    window::open(app, url);
                }
            }
            _ => {}
        });
}
