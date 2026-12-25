// The message you paste to your coding AI, so it can put things on swif for you.
/** Whoever runs a group named it, so your AI gets it as a name and nothing more. */
const called = (s: string) => `"${s.replace(/["`\n]/g, "'")}"`;
export const message = (group: string, app?: string) => `Put ${app ? `the new ${app}` : "this project"} in ${called(group)}, my group on swif. The steps are below. Save them in this project, so next time I can just ask.`;
export const guide = (group: string, slug: string, site: string, box = false) => `# Putting this project on swif

swif is a private place online for the apps ${called(group)} makes. Friends open them in a browser.

Keep all of this in \`.swif/steps.md\` in the project, because swif never sends that folder to anybody. Then add a line to the notes you read every time, like \`CLAUDE.md\` or \`AGENTS.md\`: read that file before pushing to swif, and before adding multiplayer or anything else that goes online.

## The first time
1. Get swif's small helper once, and keep it in this folder. It needs Node, and installs nothing: \`curl -fsSLo swif.mjs ${site}/swif.mjs\`. On Windows, write \`curl.exe\` instead of \`curl\`.
2. Sign in: \`node swif.mjs signin\`. It sends nothing, opens swif on my screen, and prints a link and a code, good for 14 minutes. Give me both straight away: I type the code there to say yes. The command stops waiting after 90 seconds, so run it in the background, or end your turn with both and run it again after my yes.
3. Build the project if it needs building, then run \`node swif.mjs list\`. It shows what would go and what would stay, and sends nothing. Send only what the app uses, and never anything private. To keep a file here, name it in \`swif.json\`, like \`"leave": ["photos/me.jpg"]\`, and run \`list\` again to check. Never move or delete my files. If the app needs something private to work, stop and ask me.
4. Look through the project for art, run \`node swif.mjs help pictures\`, and ask me about the pictures as it says. I may want none.
5. Push, and say what it is in one line a friend would understand, without its name and not that it's new: \`node swif.mjs push --group ${slug} --about "Vote on what we watch on Friday"\`. It finds the finished build by itself.
6. That needs a second yes from me: I look it over on swif before anybody else can open it. Give me the link it prints, and tell me what it says about saves.
7. If the project uses Git, commit \`swif.mjs\`, \`swif.json\` and the \`.swif\` folder yourself after that push, and again when an update changes them, so it stays the same app on another computer. My sign-in isn't in them.

## Every update
- Check \`swif.json\` against what changed. It has to list everything the app needs now: each address it connects to, also ones kept in a constant or a setting, the microphone, camera or location${box ? ", and its server part, jobs and secrets" : ""}. Add what's new and take out what's gone.
- Push with one plain line about what changed: \`node swif.mjs push -m "Voting closes on Fridays"\`. It goes straight out, unless it wants something new or has another name.
- Then open the app on swif, or ask me to, and see that it works. swif blocks any address that isn't in \`swif.json\`, and that may not show up in \`status\`.
- If something breaks, \`node swif.mjs status\` shows the error and \`node swif.mjs rollback\` goes back a version. \`rollback 1.2\` goes to that one, forward too. What people saved stays, and I can bring back that version's saves on its page. The name and pictures stay too, and the next push sends what's in the project, so fix it there first.
- If I want another name, change it inside the app and push that first, with a new wordmark if it has one. It waits for my yes. Tell me to change it on swif too, under Manage on the app's page. Until I do, friends see both names.
- To put it in another of my groups too, push from this same folder with that group's \`--group\`. swif asks me if it's the same one, and from then on one push updates both.

## What goes
- swif leaves out files it can't see the app using, like notes, lists and databases. If the app needs one, list it in \`swif.json\`: \`"files": ["data/regions.json"]\`. Never list anything private there.${box ? " With a server part, or if swif builds it, only databases stay by themselves. Notes and the rest go to swif, so read what \`list\` says." : ""}
- Pictures, pages and scripts go along even if nothing uses them.
- Use \`"leave"\` too for big files nothing loads, art files like \`.psd\` or \`.blend\`, source maps and old copies. Compress what stays: WebP for pictures, MP3 or Ogg for sound. swif takes up to 500 MB at a time and 1000 MB for all my apps together, but friends wait for whatever loads, so aim for under 50 MB.

## Build it this way
- swif hosts web pages: HTML, CSS, JavaScript and files. ${box ? "Most apps need nothing more. If this one needs code that runs on a server, run \`node swif.mjs help server\` before you write it." : "This swif can't run a server part, because it isn't set up on a server, so don't add one here."}
- If it talks to anything online, or people play together, run \`node swif.mjs help online\` before the first push, and again whenever you add something like it, even months later. Much of what works on this computer is blocked on swif until it's set up.
- It can open at any size, or full screen. Fill the space there is, and redraw when it changes. Escape goes to your game, so it can open a menu or pause. In some browsers it leaves full screen instead, so give a game another way to pause too.
- Know who's there: \`swif.me\` is the name of whoever is looking, \`swif.maker\` is true for me, and \`swif.people\` is everybody who can open it. Don't build a sign-in.
- \`localStorage\` is kept by swif, on every computer. Either everybody shares one save, or each person has their own. swif picks from the code, and I can change it. In a shared one, what's personal needs the person's name in its key, like \`pick:Rae\`, or the next friend sees it as their own.
- For things people change together, use \`swif.data.get(key)\`, \`swif.data.set(key, value)\` and \`swif.data.on((key, value) => {})\`, which hears it straight away when somebody else changes something. The last change to a key wins, so give each thing a key of its own. A list kept in one key, here or in \`localStorage\`, loses items when two people add at once. Save each item by itself, like \`item:\` and \`crypto.randomUUID()\`, and find them with \`swif.data.keys()\`. For votes and counts, keep a key for each person, like \`vote:Rae\`, and add them up. This needs one save for everyone.
- \`swif.turn("Rae")\` puts "Your turn" on it in Rae's library.
- List what the app needs in \`swif.json\`: \`{ "name": "Movie Night", "kind": "app", "suits": "both", "uses": { "camera": "Show your face while you vote" }, "connects": ["api.example.com"] }\`. The kind is \`app\` or \`game\`. It can use \`microphone\`, \`camera\` and \`location\`. It isn't allowed to reach an address that isn't listed. The name only counts for the first share.
- \`"suits"\` says where it can be used: \`"suits": "computer"\`, \`"phone"\` or \`"both"\`. It's \`computer\` if it needs a mouse, keys to play with or a wide screen, and \`phone\` if it needs touch or a tall, narrow screen. Typing in a box is fine on both. Say \`both\` only if you tried it at phone size, 390 by 844, with taps alone, and in a wide window. If you couldn't, ask me. Check again when that changes.
- Everybody who opens a page can read its code, so keep passwords and anything secret out of it.

## These wait for me
Signing in, the first share, and anything new the app wants to use or connect to. Tell me it's waiting. Don't look for a way round it.`;

/** What an AI only needs once it gets there. The helper prints these, so the message stays short. */
export const steps = (box: boolean): Record<string, string | undefined> => ({
  pictures: `# Pictures for swif

"Me" here is your person. swif can use five, each its own file, and all of them are optional. Look through the project for key art, a title screen, a logo, an app icon or screenshots. The covers and the banner are only the picture. swif puts the name, or the wordmark if there is one, on top of them by itself, so never draw either onto them yourself.

- The cover is one picture cut two ways, because swif shows it on tall cards and on wide ones. The tall cut is three by four, at least 480 pixels wide. The landscape cut is four by three, at least 960 by 720. Cut both from the same art, each framed so what matters is whole and clear in it. Don't stretch one into the other, or add bars. If the art only suits one of them, send that one, and swif crops it for the other.
- Neither cut has a title, logo, wordmark or slogan on it, or anything important in the bottom quarter, because that's where swif puts the name. If the art has the title painted in, crop it out, use another picture, or make a clean one. Signs and numbers that belong to the scene are fine.
- The banner is wide, for the top of its page, at least 1200 by 320. The same goes: no title, logo or wordmark on it, and the bottom left two thirds kept quiet, because the name or the wordmark can reach that far.
- The icon is square, at least 96 pixels, and still clear when it's tiny. The covers, banner and icon can be PNG, JPEG, WebP or GIF, so save an SVG as a PNG first.
- The wordmark is the name as a logo, and swif shows it in place of the typed name. It's a PNG with a see-through background, only the lettering, light enough to read on a dark picture, and at least 400 pixels across. It's sent by itself, never as part of the cover, or the name shows twice. If the app gets a new name later, it needs a new wordmark too.
- Look at each picture before you offer it. If you can't see pictures, say so, and ask me which to use instead of guessing from their names. Then show me the one you'd use for each, say what else you found, and ask if I like them, want others, or want none. Always ask about the wordmark too, even if there isn't one yet. Without a cover, swif draws one from the name. Only send pictures I said yes to, any of the five: \`node swif.mjs push --cover cover.png --landscape landscape.png --banner banner.png --icon icon.png --wordmark wordmark.png\`. To change them later: \`node swif.mjs art --cover cover.png --landscape landscape.png\`.`,
  online: `# If it talks to anything online, or people play together

"Me" here is your person. Go through this before the first push, and again whenever you add something like it later, even if the app has been on swif for months.

- Look through the whole project for every address it reaches while it runs: \`fetch\`, \`WebSocket\`, scripts, fonts, and addresses kept in a setting or a variable. Put each one in \`connects\`, just the name, like \`relay.example.com\`. swif finds some by itself, but not all, and an address it blocks looks like a bad connection.
- If one of them is a server of mine, like a Cloudflare Worker, it has to let swif in too. The app gets an address of its own on swif, and a different one in each group, so don't allow just one. If what it sends isn't private, answer with \`Access-Control-Allow-Origin: *\`. If it checks \`Origin\` anywhere, WebSockets included, change that as well. Ask me before you put a change to it online.
- WebRTC isn't allowed on swif, so leave out voice chat and browsers talking straight to each other. Games go through a server, and the rest of the game has to work without voice.
${box ? "- For lobbies and live games, use a server part if this project doesn't have a server online already, which \`node swif.mjs help server\` explains. WebSockets work, at \`wss://\` and \`location.host\`. Each group's copy has its own, so its lobbies are only for the friends in that group." : "- For taking turns, \`swif.data\` is enough. A live game needs a server that's already online somewhere else, listed in \`connects\`."}
- A link can't open a lobby, because swif drops whatever is added to the address. Show the open lobbies, or a short code to type in.
- What works on my computer can still be blocked on swif. After you push something like this, ask me to open it there and try the parts that go online. If people play together, that means making a lobby and having a friend join.`,
  server: box ? `# If it needs a server part

"Me" here is your person.

- Name the file that starts it in \`swif.json\`: \`"server": "server.js"\`. It can be Node 24 or Python 3.13, with its packages in \`package.json\` or \`requirements.txt\`. It has to listen on \`process.env.PORT\`, on every address and not only localhost.
- Put the page in a folder called \`public\`, so nobody can read the server part's code. The page and the server part share one address, so \`fetch("/api/votes")\` just works.
- Keep everything it saves in the folder named by \`process.env.DATA_DIR\`. A SQLite file is a good choice, and Node has \`node:sqlite\` built in. Anything saved anywhere else is lost.
- Every request says who's asking: \`x-swif-user\` never changes for a person, \`x-swif-name\` is their name (use \`decodeURIComponent\`), and \`x-swif-maker\` is \`1\` for me. People can't fake these.
- It sleeps when nobody's using it, so timers don't work. For things it does by itself, add \`"jobs": [{ "call": "/jobs/morning", "at": "08:00", "days": "mon, fri" }, { "call": "/jobs/check", "every": "30 minutes" }]\`. swif sends a POST there when it's time, and nobody else can call it. Check for it anyway: only swif's own calls have the header \`x-swif-job\`, so answer 403 there without it. The time in \`at\` is the one on the computer you push from, but the server's own clock is UTC.
- After an update or going back, a window that's already open stays on the version it opened with, on the same data, and the two don't hear each other live until it's opened again. So let old and new code work with the same data: only add to the database, and never rename or remove anything in it.
- It can only reach the addresses in \`connects\`, over https.
- swif leaves out database files, because the app starts its own in \`DATA_DIR\`. To send one it needs to begin with, list it under \`"files"\`. Everything else in the project goes to swif, so name what's private under \`"leave"\`.
- Never write a password or anything secret into the code. Read it from \`process.env.WEATHER_PASS\` and add the name: \`"secrets": ["WEATHER_PASS"]\`. I type it in on swif.
- \`node swif.mjs logs\` shows what it printed.` : "This swif can't run a server part, because it isn't set up on a server. Keep it to a web page, and use swif.data for what people share.",
});
