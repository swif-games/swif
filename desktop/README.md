# swif for Windows, Mac and Linux

A window that shows a swif: ours, at https://swif.games, or [your own](#one-for-your-own-swif). The interface updates with that swif; the app around it updates itself.

```bash
npm install
npm run dev                                          # opens the swif you started with npm start. SWIF_URL points it somewhere else (debug builds only)
node release.mjs --site https://example.com          # builds the app for your own swif, see below
(cd src-tauri && cargo test)                         # which addresses and links are allowed
```

Each kind is built on its own kind of computer. All of them need [Node](https://nodejs.org) 24 or newer and [Rust](https://rustup.rs), and:

- **Windows:** the Visual Studio C++ build tools.
- **Linux:** an Intel or AMD processor, and on Ubuntu or Debian the packages below. The app runs on systems as new as the one it's built on, or newer, so build it on an old one. Ubuntu 22.04 is a good choice.
- **Mac:** Apple's command line tools (`xcode-select --install`), and Rust for both kinds of Mac (`rustup target add aarch64-apple-darwin x86_64-apple-darwin`).

```bash
sudo apt install build-essential curl file wget xdg-utils libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev libssl-dev libxdo-dev patchelf
```

The Windows app is the one in use. The Linux app has been built and tried on Ubuntu 22.04, without a graphics card. The Mac app has been built and tried on a Mac with an Apple chip. **Nobody has tried it on a Mac with an Intel chip yet.** If you do, tell us how it went.

## One for your own swif

```bash
npm install
node release.mjs --site https://example.com
```

It fills `../data/desktop-example.com` and prints the two lines that put it on your server. Your friends get it at `https://example.com/download`. Run it again to send out a new version: it counts up by itself, and installed copies update. For more than one kind of computer, run it on each, and put each one on your server before you build the next. They then share a version. New versions of swif itself don't need that, because the app shows whatever your server has.

- The first time, it makes a key that signs your updates, `example.com.key` in `.swif/keys` in your home folder. Keep a copy of everything in there that starts with `example.com`. Without it, the apps you handed out can't update.
- Building on another computer? Copy those files there first, into the same folder.
- It's called `swif example.com` and has its own data and links, so it can sit on the same computer as the one for our swif.
- It only opens the address it was built for. If your swif moves to another domain, build a new one and have people install that.

### A Mac app without a Mac

GitHub can build it on one of its Macs. That's free for public repositories, and uses up your minutes in private ones. This way of building it hasn't been tried yet.

1. Build the Windows or Linux app first, and put it on your server. That makes your key.
2. Fork this repository. In your fork, under Settings, Secrets and variables, Actions, add three secrets from `.swif/keys`: `SWIF_APP_KEY` (what's in `example.com.key`), `SWIF_APP_KEY_PUB` (`example.com.key.pub`) and `SWIF_APP_PASSWORD` (`example.com.password`).
3. Under Actions, choose **Mac app**, then **Run workflow**, and give it your address.
4. When it's done, download `mac` from the bottom of its page and unpack it. In the two lines from step 1, use that folder.

Anybody with that key can send an update to everyone who has your app, so only do this in a repository where you trust everyone who can change it.

## Releasing the one for our swif

Only for the swif project itself, because it needs our key: `node release.mjs 0.1.1 --official --notes "What changed"`. It fills `../data/desktop`, or the folder you give `--out`.

What makes it ours, like its name, its address and the key its updates are checked with, is in `official.json`. Without `--official`, none of that goes in.

`release.mjs` sets the version, builds, and writes three files. Our swif serves that folder at `https://swif.games/desktop/`:

- What installed copies download: `swif_<version>_x64-setup.exe`, `swif_<version>_amd64.AppImage` or `swif_<version>.app.tar.gz`
- What the download button gives: `swif-setup.exe`, `swif.AppImage` or `swif.dmg`
- `latest.json`: tells installed copies there's something new. It's written last, and must never be cached.

Every release needs a higher number than the last.

Installed copies look at start and every 4 hours. If nobody has clicked or typed yet, the app updates and reopens. Otherwise the update waits until the app closes, or until "Restart to update" in the tray menu.

## The Windows installer

It's Tauri's own NSIS script with one window drawn over it. `installer/hooks.nsh` swaps the pages and holds the words, and `installer/scene.cpp` draws the window. Its pictures and fonts are packed into `installer/swifscene.dll`, which is committed, so a release needs nothing extra.

After changing `scene.cpp`, the night scene (`../src/lib/night.ts`) or the wordmark, run `node installer/build.mjs` and commit the new `.dll`. After moving to a newer `@tauri-apps/cli`, check that installing over an existing copy still goes straight from Install to the progress bar: that step counts Tauri's pages.

## Its key

Updates are signed with `~/.swif/keys/swif-updater.key` and the password beside it. **If they're lost, installed copies can never update again**; everybody would have to download swif by hand. Anyone who has both can push an update to everyone. Keep a backup somewhere safe, and never put them in the repo.

There's no Windows code signing certificate, so Windows warns about an unknown publisher the first time somebody installs it. Updates don't show that. The Mac app isn't signed with an Apple account either, so a Mac won't open it until the person allows it in System Settings.

## Good to know

- The site can't reach the app or the PC: there are no permissions for it, and `src-tauri/tauri.conf.json` should stay that way.
- Only the swif it was built for opens in the window. Everything else goes to the person's own browser, so a sign-in page on another address won't work inside the app.
- `swif://join/<code>` opens `/j/<code>` and `swif://signin/<code>` opens `/signin/<code>`. Codes are 8 to 64 of `a-z0-9`. Your own has links of its own, like `swif-example-com://join/<code>`. A hyphen in your address counts double: `my-swif.com` gets `swif-my--swif-com://`.
- The site can tell it's in the app by `SWIFDesktop/<version>` at the end of the user agent.
- The Linux app is one file, an AppImage, with nothing to install. Each time it opens, it puts itself in the menu and takes swif's links, wherever the file is by then.
- A Mac has no notifications for pages in an app, so the Mac app doesn't show any.
- `src-tauri/src/engine/` holds what differs between the browsers inside: `windows.rs` for WebView2, `webkit.rs` for Linux and Mac.
- The icon is `icon.svg`. After changing it: `npx tauri icon icon.svg -o src-tauri/icons`, then keep only the files `tauri.conf.json` names.
- `test/` has a pretend site and settings for a separate "swif Test" app, which may use plain `http`: `npx tauri build --features local-test --config test/test.conf.json` (it needs the key in `TAURI_SIGNING_PRIVATE_KEY`, as `release.mjs` does, unless you also turn off `bundle.createUpdaterArtifacts`). It has its own link scheme, `swif-test://`, so uninstalling it leaves the real one alone.
