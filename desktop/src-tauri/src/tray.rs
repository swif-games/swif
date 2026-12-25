use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle,
};

use crate::{update, window};

const ID: &str = "swif";

pub fn build(app: &AppHandle) -> tauri::Result<()> {
    // A Mac draws this in the menu bar's own color, and a click there opens the menu. Elsewhere it's drawn as it is.
    #[cfg(target_os = "macos")]
    let icon = tauri::include_image!("icons/menubar.png");
    #[cfg(not(target_os = "macos"))]
    let icon = app.default_window_icon().expect("bundled icon").clone();
    TrayIconBuilder::with_id(ID)
        .icon_templated(icon)
        .tooltip(format!("swif {}", app.package_info().version))
        .menu(&menu(app, false)?)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => window::focus(app),
            "update" => update::restart(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if cfg!(target_os = "macos") {
                return;
            }
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                window::focus(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

pub fn offer_update(app: &AppHandle) {
    if let (Some(tray), Ok(menu)) = (app.tray_by_id(ID), menu(app, true)) {
        let _ = tray.set_menu(Some(menu));
    }
}

fn menu(app: &AppHandle, update: bool) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::with_items(app, &[&MenuItem::with_id(app, "open", "Open swif", true, None::<&str>)?])?;
    if update {
        menu.append(&MenuItem::with_id(app, "update", "Restart to update", true, None::<&str>)?)?;
    }
    menu.append(&MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?)?;
    Ok(menu)
}
