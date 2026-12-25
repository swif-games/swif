# Other people's work in here

swif includes these, each under its own license. What `npm install` and Rust fetch isn't in this repository and comes with its own. The desktop app has a `licenses.txt` beside it for those, which `desktop/licenses.mjs` writes when it's built.

| What | Where | License |
|---|---|---|
| [Anthropic's library](https://github.com/anthropics/anthropic-sdk-typescript), in one file | `server/vendor/anthropic` | Apache 2.0, see the `LICENSE` beside it. It has standardwebhooks, @stablelib/base64 (both MIT) and fast-sha256 (public domain) inside, see `LICENSES-OTHERS` |
| [resvg-js](https://github.com/yisibl/resvg-js), copyright 2021-present yisibl | `server/vendor/resvg` | [MPL 2.0](https://www.mozilla.org/MPL/2.0/). See the `LICENSE` beside it. Its source is at that address. It has other people's Rust libraries inside, see `LICENSES-OTHERS` |

The fonts are all under the SIL Open Font License 1.1, in [src/fonts/OFL.txt](src/fonts/OFL.txt). They're in `src/fonts`, `server/vendor` and `desktop/page`, and drawn into the picture in `desktop/installer/swifscene.dll`.

- Special Gothic Condensed One. Copyright 2022 The Special-Gothic Project Authors (https://github.com/AlistairMcCready/Special-Gothic)
- Figtree, made narrower by `deploy/narrow.py` and called Figtree Narrow here. Copyright 2022 The Figtree Project Authors (https://github.com/erikdkennedy/figtree)
- Geist and Geist Mono. Copyright 2024 The Geist Project Authors (https://github.com/vercel/geist-font)
- Instrument Serif. Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif)
- Limelight. Copyright 2010 Sorkin Type Co, with Reserved Font Name Limelight
- Rye. Copyright 2010 Sorkin Type Co, with Reserved Font Name Rye
- VT323. Copyright 2011 The VT323 Project Authors (peter.hull@oikoi.com)
