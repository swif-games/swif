//! Keeps the app itself up to date. It never closes the app under somebody who is using it.

use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    time::Duration,
};

use tauri::{AppHandle, Manager};
use tauri_plugin_updater::{Result, Update, UpdaterExt};

use crate::{engine, tray, window};

const EVERY: Duration = Duration::from_secs(4 * 60 * 60);
const AFTER_A_FAILURE: Duration = Duration::from_secs(15 * 60);

/// A downloaded and checked update, waiting for the app to close.
#[derive(Default)]
pub struct Updates {
    ready: Mutex<Option<(Update, Vec<u8>)>>,
    open_again: AtomicBool,
    /// Somebody asked for it, and it's on its way.
    asked: AtomicBool,
}

pub fn watch(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut just_started = true;
        loop {
            let found = download(&app).await;
            let wait = if found.is_err() { AFTER_A_FAILURE } else { EVERY };
            if let Ok(Some(version)) = found {
                if just_started && unused(&app).await && first_try(&app, &version) {
                    return restart(&app);
                }
                tray::offer_update(&app);
            }
            just_started = false;
            tokio::time::sleep(wait).await;
        }
    });
}

/// Fetches a newer version if there is one that isn't already waiting.
async fn download(app: &AppHandle) -> Result<Option<String>> {
    let check = app.updater_builder().timeout(Duration::from_secs(30)).build()?;
    let Some(mut update) = check.check().await? else { return Ok(None) };
    let updates = app.state::<Updates>();
    if updates.ready.lock().unwrap().as_ref().is_some_and(|(have, _)| have.version == update.version) {
        return Ok(None);
    }
    update.timeout = Some(Duration::from_secs(20 * 60));
    let bytes = update.download(|_, _| {}, || {}).await?;
    let version = update.version.clone();
    *updates.ready.lock().unwrap() = Some((update, bytes));
    Ok(Some(version))
}

/// Nobody has clicked or typed in the window yet, in swif or in a friend's app inside it.
async fn unused(app: &AppHandle) -> bool {
    // There's nothing to ask until the page is up.
    let shell = app.state::<window::Shell>();
    for _ in 0..100 {
        if shell.opened() > 0 {
            break;
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
    if shell.opened() != 1 {
        return false;
    }
    !engine::touched(app)
}

/// An update that didn't take must not restart the app over and over, so each version
/// gets one go at startup. After that it waits for the app to close.
fn first_try(app: &AppHandle, version: &str) -> bool {
    let Ok(folder) = app.path().app_local_data_dir() else { return false };
    let note = folder.join("last-update");
    if std::fs::read_to_string(&note).is_ok_and(|tried| tried == version) {
        return false;
    }
    std::fs::create_dir_all(&folder).and_then(|_| std::fs::write(note, version)).is_ok()
}

/// Somebody pressed "Restart to update". It may not have been downloaded yet.
pub fn now(app: AppHandle) {
    if app.state::<Updates>().asked.swap(true, Ordering::Relaxed) {
        return;
    }
    tauri::async_runtime::spawn(async move {
        let _ = download(&app).await;
        let updates = app.state::<Updates>();
        let ready = updates.ready.lock().unwrap().is_some();
        if ready {
            return restart(&app);
        }
        updates.asked.store(false, Ordering::Relaxed);
    });
}

/// Closes the app, installs the waiting update and opens the app again.
pub fn restart(app: &AppHandle) {
    app.state::<Updates>().open_again.store(true, Ordering::Relaxed);
    app.exit(0);
}

/// Runs last, once the window's size and place are saved. On Windows, installing ends the process.
pub fn install_waiting(app: &AppHandle) {
    let updates = app.state::<Updates>();
    let Some((update, bytes)) = updates.ready.lock().unwrap().take() else { return };
    let open_again = updates.open_again.load(Ordering::Relaxed);
    let _ = update.restart_after_install(open_again).install(bytes);
    if open_again {
        // Lets go of being the only copy, or the new one would leave again. And whatever link opened this one has been used.
        app.cleanup_before_exit();
        let mut env = app.env();
        env.args_os.truncate(1);
        tauri::process::restart(&env);
    }
}
