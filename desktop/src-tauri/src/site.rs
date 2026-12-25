//! Which addresses belong in the window, and which don't.

use tauri::Url;

/// Where the bundled "Can't reach swif" page lives inside the app.
pub const OFFLINE_PAGE: &str = if cfg!(windows) { "http://tauri.localhost/" } else { "tauri://localhost/" };

/// The site this app opens. `release.mjs` says whose. Without it, it's the swif you're trying on this computer. Once it's built, only debug and test builds can be pointed somewhere else.
pub fn home() -> Url {
    #[cfg(any(debug_assertions, feature = "local-test"))]
    if let Some(url) = std::env::var("SWIF_URL").ok().and_then(|u| Url::parse(&u).ok()) {
        return url;
    }
    let home = if cfg!(feature = "local-test") { "http://127.0.0.1:4787/" } else { option_env!("SWIF_HOME").unwrap_or("http://swif.localhost:8787/") };
    Url::parse(home).expect("a fixed address")
}

/// What to do when the window is asked to go to an address.
#[derive(Debug, PartialEq)]
pub enum Go {
    /// Part of swif: stay in the window.
    Site,
    /// The bundled page.
    Offline,
    /// The "Try again" button on the bundled page.
    TryAgain,
    /// The page asks for the window to come to the front, after somebody pressed its notification.
    Show,
    /// Somebody pressed "Restart to update" on the page.
    Update,
    /// Somebody else's website: the person's own browser.
    Browser,
    Nowhere,
}

pub fn sort(url: &Url, home: &Url) -> Go {
    let web = matches!(url.scheme(), "http" | "https");
    let named = !url.username().is_empty() || url.password().is_some();
    if web && !named && url.origin() == home.origin() {
        Go::Site
    } else if url.as_str() == OFFLINE_PAGE {
        Go::Offline
    } else if url.host_str() == Some("tauri.localhost") || url.scheme() == "tauri" {
        if url.path() == "/try" { Go::TryAgain } else { Go::Nowhere }
    } else if url.as_str() == "swif://show" {
        Go::Show
    } else if url.as_str() == "swif://update" {
        Go::Update
    } else if web {
        Go::Browser
    } else {
        Go::Nowhere
    }
}

/// What its links start with. Each swif has its own, so two apps on one PC never open each other's.
/// A hyphen counts double, or `foo-bar.com` and `foo.bar.com` would share theirs.
/// `links` in server/config.ts and release.mjs work it out the same way. `SWIF_LINKS` sets it to something else, there and here.
pub fn scheme(home: &Url) -> String {
    if cfg!(feature = "local-test") {
        return "swif-test".into();
    }
    match option_env!("SWIF_LINKS") {
        Some(links) => links.into(),
        None => format!("swif-{}", home.host_str().unwrap_or_default().replace('-', "--").replace(|c: char| !c.is_ascii_alphanumeric() && c != '-', "-")),
    }
}

/// Turns `swif://join/<code>`, `signin`, `agent` and `share` links into an address on the site.
pub fn from_link(link: &str, home: &Url) -> Option<Url> {
    let rest = link.strip_prefix(&scheme(home))?.strip_prefix("://")?;
    let (page, code) = rest.strip_suffix('/').unwrap_or(rest).split_once('/')?;
    let page = match page {
        "join" => "j",
        "signin" => "signin",
        // A coding AI's first sign-in, and the first look at what it sent.
        "agent" => "agent",
        "share" => "share",
        _ => return None,
    };
    let plain = code.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit());
    if !plain || !(8..=64).contains(&code.len()) {
        return None;
    }
    home.join(&format!("/{page}/{code}")).ok()
}

/// The answers a proxy gives when swif behind it is down.
pub fn is_down(status: i32) -> bool {
    matches!(status, 502..=504 | 520..=530)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(url: &str) -> Go {
        sort(&Url::parse(url).unwrap(), &Url::parse("https://example.com/").unwrap())
    }

    #[test]
    fn only_the_site_stays_in_the_window() {
        assert_eq!(at("https://example.com/"), Go::Site);
        assert_eq!(at("https://example.com:443/j/abc?x=1#y"), Go::Site);
        assert_eq!(at("http://example.com/"), Go::Browser);
        assert_eq!(at("https://example.com:8443/"), Go::Browser);
        assert_eq!(at("https://moth.example.com/"), Go::Browser);
        assert_eq!(at("https://example.com.evil.com/"), Go::Browser);
        assert_eq!(at("https://example.com@evil.com/"), Go::Browser);
        assert_eq!(at("https://me@example.com/"), Go::Browser);
        assert_eq!(at("https://evil.com/example.com"), Go::Browser);
    }

    #[test]
    fn nothing_but_the_web_goes_to_the_browser() {
        for url in ["file:///C:/Windows/notepad.exe", "javascript:alert(1)", "data:text/html,hi", "about:blank", "ms-settings:", "swif://join/abcdefgh", "blob:https://example.com/1"] {
            assert_eq!(at(url), Go::Nowhere, "{url}");
        }
    }

    #[test]
    fn the_bundled_page() {
        assert_eq!(at(OFFLINE_PAGE), Go::Offline);
        assert_eq!(at("http://tauri.localhost/try"), Go::TryAgain);
        assert_eq!(at("http://tauri.localhost/else"), Go::Nowhere);
    }

    #[test]
    fn a_pressed_notification() {
        assert_eq!(at("swif://show"), Go::Show);
        assert_eq!(at("swif://show/x"), Go::Nowhere);
        assert_eq!(from_link("swif://show", &Url::parse("https://example.com/").unwrap()), None);
    }

    #[test]
    fn restart_to_update() {
        assert_eq!(at("swif://update"), Go::Update);
        assert_eq!(at("swif://update/x"), Go::Nowhere);
        assert_eq!(from_link("swif://update", &Url::parse("https://example.com/").unwrap()), None);
    }

    #[test]
    fn somebodys_own_swif() {
        let home = Url::parse("https://my-friends.example.com/").unwrap();
        let to = |link: &str| from_link(link, &home).map(|u| u.to_string());
        assert_eq!(to("swif-my--friends-example-com://signin/abcd1234").as_deref(), Some("https://my-friends.example.com/signin/abcd1234"));
        assert_eq!(to("swif://signin/abcd1234"), None);
        assert_eq!(from_link("swif-my--friends-example-com://signin/abcd1234", &Url::parse("https://example.com/").unwrap()), None);
        // Two addresses that look alike don't open each other's links.
        assert_ne!(scheme(&home), scheme(&Url::parse("https://my.friends.example.com/").unwrap()));
    }

    #[test]
    fn links() {
        let home = Url::parse("https://example.com/").unwrap();
        let to = |link: &str| from_link(link, &home).map(|u| u.to_string());
        assert_eq!(to("swif-example-com://join/abcd1234").as_deref(), Some("https://example.com/j/abcd1234"));
        assert_eq!(to("swif-example-com://join/abcd1234/").as_deref(), Some("https://example.com/j/abcd1234"));
        assert_eq!(to("swif-example-com://signin/abcd1234").as_deref(), Some("https://example.com/signin/abcd1234"));
        assert_eq!(to("swif-example-com://agent/abcd1234").as_deref(), Some("https://example.com/agent/abcd1234"));
        assert_eq!(to("swif-example-com://share/abcd1234").as_deref(), Some("https://example.com/share/abcd1234"));
        assert!(to(&format!("swif-example-com://join/{}", "a".repeat(64))).is_some());
        let long = format!("swif-example-com://join/{}", "a".repeat(65));
        for bad in ["swif-example-com://join/abc1234", &long, "swif-example-com://join/ABCD1234", "swif-example-com://join/../admin123", "swif-example-com://join/abcd1234/x", "swif-example-com://join/abcd1234?x=1", "swif-example-com://join/abcd%2f1234", "swif-example-com://join/abcd1234//", "swif-example-com://other/abcd1234", "swif-example-com://join/", "swif-example-com://", "swif-example-com:join/abcd1234", "https://join/abcd1234", " swif-example-com://join/abcd1234", "swif-example-com://join/abcd1234\n"] {
            assert_eq!(to(bad), None, "{bad:?}");
        }
    }
}
