//! What an installer does on Windows. On Linux swif is one file that opens straight away, so it does this itself.

use std::{fs, path::Path, process::Command};

use tauri::{AppHandle, Manager, Url};

use crate::site;

/// Puts swif in the menu, and lets it open its own links. Every time, because the file may have been moved.
pub fn settle(app: &AppHandle) {
    let Some(file) = app.env().appimage else { return };
    let Ok(data) = app.path().data_dir() else { return };
    let (id, name) = (&app.config().identifier, app.config().product_name.as_deref().unwrap_or("swif"));
    let link = format!("x-scheme-handler/{}", site::scheme(&site::home()));
    // Between quotes, these need a backslash, and the file format takes one off as well.
    let path = file.to_string_lossy();
    let quoted: String = path.chars().map(|c| match c { '\\' => "\\\\\\\\".into(), '"' | '`' | '$' => format!("\\\\{c}"), '%' => "%%".into(), c => c.to_string() }).collect();
    // Some versions of xdg-open can't read quotes, so they're only there when they have to be.
    let plain = path.chars().all(|c| c.is_ascii_alphanumeric() || "/._-".contains(c));
    let run = if plain { path.to_string() } else { format!("\"{quoted}\"") };
    let entry = format!(
        "[Desktop Entry]\nType=Application\nName={name}\nComment=The games and apps you and your friends make\nExec={run} %u\nTryExec={}\nIcon={id}\nCategories=Game;\nMimeType={link};\nStartupWMClass=swif\nTerminal=false\n",
        path.replace('\\', "\\\\"),
    );
    let (menu, desktop) = (data.join("applications"), format!("{id}.desktop"));
    if fs::read_to_string(menu.join(&desktop)).is_ok_and(|have| have == entry) {
        return;
    }
    let icons = data.join("icons/hicolor/128x128/apps");
    let put = |folder: &Path, name: &str, what: &[u8]| fs::create_dir_all(folder).and_then(|_| fs::write(folder.join(name), what));
    let _ = put(&icons, &format!("{id}.png"), include_bytes!("../icons/128x128.png"));
    if put(&menu, &desktop, entry.as_bytes()).is_ok() {
        let _ = outside("update-desktop-database").arg(&menu).status();
        let _ = outside("xdg-mime").args(["default", &desktop, &link]).status();
    }
}

pub fn browse(url: &Url) {
    let url = url.to_string();
    std::thread::spawn(move || outside("xdg-open").arg(url).status());
}

/// Another program on this computer. It must not get the libraries swif brings along, or it may not start.
fn outside(program: &str) -> Command {
    let mut command = Command::new(program);
    let Some(ours) = std::env::var("APPDIR").ok().filter(|a| !a.is_empty()) else { return command };
    for (name, value) in std::env::vars() {
        if value.contains(&ours) {
            let left: Vec<_> = value.split(':').filter(|part| !part.is_empty() && !part.contains(&ours)).collect();
            if left.is_empty() { command.env_remove(name) } else { command.env(name, left.join(":")) };
        }
    }
    command
}
