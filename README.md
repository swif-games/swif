<p align="center">
  <img src="docs/pictures/banner.webp" alt="swif: software with friends" width="100%">
</p>

<p align="center">
  <b>A private library for the apps and games you and your friends make for each other.</b><br>
  Free and open source, on a server of your own.
</p>

<p align="center">
  <a href="#run-it-yourself">Run it yourself</a> ·
  <a href="#try-it-on-your-computer">Try it on your computer</a> ·
  <a href="docs/developing.md">Work on it</a> ·
  <a href="LICENSE">AGPL-3.0</a>
</p>

![An example group's library in swif, with five games and apps and who made each one](docs/pictures/library.webp)

## Why swif

Making a small game or app got easy, because your coding AI does most of the work. Getting it to your friends didn't. You have to put it online somewhere, know who's who, keep track of save files, and tell people about every new version.

swif does that part. Your AI puts the app in your group's library, and your friends press Play.

## What you get

- **A library for your group.** Everything you've made, in one place that only people you invite can open.
- **Sharing by asking.** Tell Claude Code, Codex or another coding AI to put your project on swif. With your approval, updates go straight out, unless the app wants to use something new.
- **Apps made to be used together.** An app knows each friend by name, and saves things like votes and scores for the whole group. When one person changes something, the others see it straight away.
- **Game nights.** Pick a game and a few times, and your friends say which ones work. swif settles on the time most of them can make, or you lock one in.
- **More than a page, if you need it.** An app can have a server part in Node or Python, with its own data, live multiplayer and a schedule.
- **Updates and a way back.** Friends get the new version the next time they open it, and you can go back to an older one.
- **Feedback.** Friends can say what's wrong or what they'd like. It goes to whoever made the app.

![Finding a time for Moon Golf: three friends can come on Friday at 8, and one still has to answer](docs/pictures/night.webp)

Every app has an address of its own, apart from swif and from the others. swif asks its maker before an app gets the microphone, camera or location, or connects to other sites. That stops accidents, not somebody determined, so only run apps from people you trust. [How that works](docs/developing.md#how-it-fits-together).

| Everything about an app on one page | An invite is one link |
|---|---|
| ![Movie Night's page: open it, give feedback, leave a note, and see what it can use](docs/pictures/app.webp) | ![An invite to The Lake House](docs/pictures/invite.webp) |

## Run it yourself

You need a server (Ubuntu, 4 GB of memory), a domain just for swif, and a free Cloudflare account. It takes about an evening, and you don't need to have done it before.

**The easy way:** paste this to an AI that can open links, and it walks you through it.

```text
Help me set up my own swif. Read this first: https://raw.githubusercontent.com/swif-games/swif/HEAD/docs/getting-started.md
```

**Or read it yourself:** [the full guide](docs/getting-started.md) has every step, and [the short version](docs/hosting.md) is for people who know their way around a server. It comes down to one line on the server, `bash deploy/host.sh example.com`, and a Cloudflare Tunnel in front.

You can also build [a standalone desktop app](desktop/README.md#one-for-your-own-swif), for Windows, Mac and Linux.

## Try it on your computer

You need [Git](https://git-scm.com/downloads) and [Node](https://nodejs.org) 24 or newer.

```bash
git clone https://github.com/swif-games/swif
cd swif
npm install
npx vite build
npm start
```

It prints a link to start with. Open that in Chrome, Edge or Firefox. Only you can open swif there, and apps with a server part don't run. Pages and games do.

Did it say `EADDRINUSE`, or that running scripts is disabled? [The guide has the answer](docs/getting-started.md#try-it-on-your-own-computer).

## Where AI comes in

- **Your own coding AI** makes the apps and puts them on swif. Use whichever you like.
- **swif's AI features** are extra, and off until you turn them on. They write descriptions and patch notes, draw covers, and look through an app for anything suspicious. You can bring a key of your own, from Anthropic, OpenAI or Google. It starts with a model that suits each job, and you can pick another. [How to turn them on](docs/getting-started.md#turn-on-swifs-ai-features).

swif works without either one.

## Good to know

- **It's early.** swif is new, so expect rough edges. On a server, it makes a backup every day. Set up [the second one](docs/getting-started.md#back-it-up) too.
- **It runs what a browser runs.** Phone apps and `.exe` files won't work.
- **It's for people you know.** A group holds up to 250, [unless you change it](docs/hosting.md#settings-you-can-change). There's no public store, and nobody finds your group without an invite.

## Get help

- **Stuck, found a bug or have an idea?** [Open an issue](https://github.com/swif-games/swif/issues).
- **Found a way in?** Please [report it privately](SECURITY.md).
- **Want to change something?** Start with [Working on swif](docs/developing.md).

## License

Copyright 2026 Darren M. swif is open source under the [GNU AGPL 3.0](LICENSE). You can use it, change it, host it and charge for it. If you change it and let other people use your version, even just as a website, you have to offer them your changed code under the same license.

`server/swif.mjs`, `server/sift.js` and `server/boot.js` are [MIT](server/LICENSE-MIT), because they end up in the projects and apps people share. The apps you put on swif are yours, under whatever license you like. Other people's work in here is listed in [NOTICE.md](NOTICE.md).
