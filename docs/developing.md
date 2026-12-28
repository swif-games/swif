# Working on swif

How to run swif from its code, test it, and find your way around in it. To set one up for friends, see [Set up your own swif](getting-started.md).

## Run it

```bash
npm install
npx vite build && npm start    # http://swif.localhost:8787, with its own data in ./data. It prints a link to start with.
npm run dev                    # the pages alone on :1440, using the server above
npm run check                  # types
```

It needs Node 24 or newer. `PORT` and `SWIF_DATA` put it on another port, with other data. Apps with a server part need the box too, see below.

## Test it

Each test starts its own server with empty data, so they can all run at once. They use Chrome, without a window. If yours isn't in the usual place on Windows, say where in `CHROME`.

```bash
node test/main.mjs      # start a group, share, invite, live changes, updates, feedback, removing somebody
node test/agent.mjs     # a coding AI publishing with the script, and signing in to the Windows app
node test/tryout.mjs    # what people tripped over, and stays fixed
node test/safe.mjs      # trying to get at things that aren't yours
node test/sturdy.mjs    # one app doing its worst, and what the others notice of it
node test/shut.mjs      # what stops working the moment it should, and odd requests that mustn't take swif down
node test/tryout2.mjs   # the second round of that
node test/back.mjs      # apps with a server part: their data, who's asking, versions, crashes, and attacks on them
node test/jobs.mjs      # schedules, Python, private values, copies, and an app changing hands
node test/door.mjs      # the only way out of a server part
node test/ai.mjs        # the AI features, against a pretend AI
node test/company.mjs   # the same with OpenAI and Google, against pretend ones
node test/away.mjs      # email and the second backup, against pretend ones
node test/take.mjs      # moving to another computer
node test/gone.mjs      # swif is away for a while, and what's open carries on by itself after that
node test/night.mjs     # game nights: asking, answering, settling on a time, and people leaving in the middle
node test/nightpage.mjs # the same on the page, while other people change it
node test/join.mjs      # an invite for somebody who has an account already, and moving a name-only one into it
node test/also.mjs      # one game in several groups: one update reaches them all, and what stays apart
node test/one.mjs       # sharing what's in another group already, and making separate copies one
node test/oneback.mjs   # the same, for apps with a server part
node test/wall.mjs      # the library from nothing to eight things, at six window sizes
node test/order.mjs     # dragging your groups into another order, with a mouse, a finger and the keyboard
node test/paste.mjs     # an invite link pasted into swif for Windows
node test/app.mjs       # an invite that opens in swif for Windows, and the app offered to somebody who joins without it
node test/fits.mjs      # what needs a computer or was made for phones, and the code that opens it on a phone
node test/play.mjs      # the window a game opens in, and full screen
node test/host.mjs      # the link that makes somebody the host, and who can start groups
node test/settings.mjs  # the settings somebody running their own can change
node test/pictures.mjs  # takes the pictures in the README again
```

`node test/key.mjs openai` (or `anthropic`, `google`) tries a real key once for each AI job. It costs a few cents at most, and doesn't keep the key.

## Server parts

`box/` runs the server parts of people's apps. It's a program of its own, so the website never has the power to run anybody's code. swif asks it over a local connection with a secret only the two have (`SWIF_BOX`, `SWIF_BOX_KEY`). Without those, swif hosts pages only and turns server parts away.

Each app gets its own container: not root, no powers, read-only but for `/data` (500 MB, kept by the disk itself) and `/tmp`, 320 MB of memory, half a processor. Each also has a second kernel (gVisor) between it and the real one, so a hole in Linux isn't a way out. A firewall shuts every road out except `box/door.ts`, which only lets it reach the addresses it lists. The box won't start without that firewall.

`box/local.ts` runs apps as plain programs with nothing sealed off. It's for the tests only, and only starts with `SWIF_BOX_UNSEALED=only-for-testing`.

These two need Windows, with a WSL called `swif` that `box/setup.sh` has been run in.

```bash
node test/box.mjs              # an app that tries to break out, in the real thing
SEALED=1 node test/back.mjs    # the feature tests, with apps sealed in Linux (also jobs.mjs)
```

## How it fits together

- `server/`: Node with no other packages. `world.ts` is the rules (who may do what), `web.ts` the web side, `intake.ts` keeps what people share, `read.ts` reads it (in `reader.ts`, apart from the server, so it can be stopped when it takes too long), `boot.js` goes first into every app, `sift.js` decides which files stay behind, `swif.mjs` is the script a coding AI uses.
- `src/`: the pages, in Svelte. `src/lib/rules.ts` is shared with the server.
- `desktop/`: the app for Windows, Mac and Linux, a window on a swif that updates itself.
- `deploy/`: setting it up on a server.

Each app has an address of its own, `<name>-<code>.example.com`, that opens only with a one-time ticket from swif. The browser keeps it away from swif, other apps and anybody's sign-in. It's also told to block every other address the app wasn't allowed, but that isn't airtight: in Chrome, WebRTC in an empty frame still gets around it, and so does looking up an address that has something written into its name. So an app made to do harm could send out what it can see itself, like friends' names and what's saved in it.
