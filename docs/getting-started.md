# Set up your own swif

swif is a private library for the apps and games you and your friends make for each other. It's free and open source, and you run it on a server of your own.

## If you're an AI helping somebody

These are for you. If you're a person, skip to [What you need](#what-you-need).

- Read the whole guide before you start. If you couldn't open all of it, ask them to paste it.
- Go one step at a time, and check each one worked before the next. Do whatever you can yourself. When it's their turn, say exactly what to click or type.
- Explain anything new in plain words. They may never have used a terminal.
- Say what something costs before they pay for it.
- You're done when a friend can open an app they shared.
- Ask first: do they want to try it on their own computer, or set it up for friends? Do they already have a domain, a server or an SSH key? What do they want to spend?
- If you can run commands, connect with `ssh` and run them yourself, one block at a time. Say what each one does first. For the first connection, use `-o StrictHostKeyChecking=accept-new`, once they agree. If you can't run commands, give them one block at a time and ask what it printed.
- `deploy/host.sh` can take longer than your time limit. Run it in the background with a log, and read the log until it finishes.
- `cloudflared tunnel login` waits about ten minutes for them to use the link. Run it in the background and give them the link from its output.
- If you were interrupted, look at what's already there before you run a step again. For step 4, see [You got interrupted in step 4](#you-got-interrupted-in-step-4).
- These are always theirs to do: making accounts, paying, signing in, choosing passwords, and anything that asks for a secret: `swif-web ai on`, `swif-web away on`, `swif-web away get` and putting `backup.key` back.
- When they're done, ask if they want swif's AI features. If so, help them get a key and choose a model for each job. For the key itself, have them run `ssh -t root@their-server swif-web ai on` in their own terminal.
- Never ask for a password or a key in the chat. Don't run the commands that show one: the host link, `backup.key` and the sign-in link. Whoever opens the host link first becomes the host. Have them run those in their own terminal, like `ssh -t root@their-server cat /srv/swif/swif-web/.swif/host-link.txt`. If they're only trying swif on their own computer, you can give them the link `npm start` prints, because it only works there.
- Don't change anything on a server that's already used for something else.
- Don't open port 8787.
- If something here doesn't match what you see, say so. Don't guess.

## What you need

- **A server.** Ubuntu 24.04, 4 GB of memory and 60 GB of disk or more, with an Intel or AMD processor (x86-64, not ARM).
- **A domain.** A whole one, like `example.com`, that isn't used for anything else. Every app gets its own address under it.
- **A Cloudflare account.** The free one is enough. It connects your domain to your server with a Cloudflare Tunnel, which is free too.

**What it costs:** swif is free. A server this size is often $10 to $25 a month, and a .com is about $11 a year. Prices change, so check before you buy.

**How long it takes:** plan on an evening. You'll copy and paste commands, and you don't need to know what they mean. A new domain can keep you waiting up to a day, and moving one you already have can take a day or two.

Your friends don't need any of this. They open your link in a browser.

Only want a look? [Run it on your own computer](#try-it-on-your-own-computer) first.

Everywhere this guide says `example.com`, use your own domain.

## 1. Get a domain

Get one just for swif, because it takes over the whole domain. If yours already has a website or email on it, buy a second one. Moving a domain to Cloudflare can stop its email. A name like `swif.example.com` won't work: Cloudflare's free certificate only covers one level, and your apps need it.

**Can you skip the domain?** Not if friends are going to use it. A Cloudflare Tunnel can work without one, but then it gives you a single random address that changes. swif needs one that stays, and another for each app.

The easiest way is to buy it from Cloudflare, because then it's connected already.

1. Make a free account at [dash.cloudflare.com](https://dash.cloudflare.com).
2. Find the page for registering a domain, search for a name you like and buy it.

**It worked when** Cloudflare lists your domain as active.

### If you already have one somewhere else

1. In Cloudflare, open Domains and choose **Add domain**, then **Connect an existing domain**. Type it in and choose the free plan.
2. Look for MX records in the list Cloudflare shows, and in the one at your domain company. They mean it's set up for email, which some companies do without asking. If anybody uses that email, or you're not sure, stop here and buy a separate domain.
3. If DNSSEC is on at your domain company, turn it off.
4. Cloudflare gives you two nameservers. At your domain company, replace the ones it has with those two. It can take a few minutes or up to a day.
5. Cloudflare also copied where the domain pointed before, and step 4 can't replace that. Under DNS, then Records, look at the ones of type A, AAAA or CNAME. Delete each one whose name is just your domain or starts with `*`. The website that was there stops working.

## 2. Get a server

This part is on your own computer. Open a terminal:

- **Windows:** press Start, type PowerShell and open it.
- **Mac:** open the app called Terminal.

To copy from it, select the text, then press Ctrl and Shift and C, or Cmd and C on a Mac. To paste, press Ctrl and V, or Cmd and V on a Mac.

### Make a key

It's how the server knows it's you, instead of a password. Run this and press Enter at each question. If it says one already exists, answer `n` and use the one you have.

```bash
ssh-keygen -t ed25519
```

This shows the public half, which is safe to share. Copy the whole line it prints:

```bash
cat ~/.ssh/id_ed25519.pub
```

### Rent the server

DigitalOcean, Hetzner and similar companies all work. Choose the cheapest one that has all of this:

- **System:** Ubuntu 24.04
- **Memory:** 4 GB or more
- **Disk:** 60 GB or more. swif uses up to 40 GB, for everything people save and its backups.
- **Processor:** Intel or AMD, not ARM
- **Where:** somewhere near your friends

Where it asks how you'll sign in, choose SSH key and paste the line you copied. Use the server only for swif.

An old PC at home works too, if it runs Ubuntu 24.04 and stays on. Open a terminal on it, type `sudo -i`, and go to step 3.

### Connect to it

The server's page shows an IP address. Put it in place of `203.0.113.10`:

```bash
ssh root@203.0.113.10
```

The first time, it asks if you trust it. Type `yes`. If your server gave you another name than `root`, use that one, then type `sudo -i`.

**It worked when** the line you type on starts with something like `root@`. Every command in steps 3 and 4 goes in this window. If it closes, connect again and carry on where you were.

## 3. Install swif

First, install Git, which fetches swif:

```bash
apt-get update
apt-get install -y git
```

Then get swif and set it up. The last line takes a few minutes:

```bash
git clone https://github.com/swif-games/swif /root/swif
cd /root/swif
bash deploy/host.sh example.com
```

**It worked when** it ends with "swif is up on 127.0.0.1:8787". Nobody can reach it from outside yet.

If it says the server has to restart first, type `reboot`, wait a minute and connect again. Then run the last two lines again. If it stops anywhere else, see [The setup stopped with an error](#the-setup-stopped-with-an-error).

### Your host link

The **host** is the person who runs a swif, and that's you. The setup made a link that makes you the host. Nobody can start a group until somebody has used it.

This shows it to you. Keep it for step 5, because it only opens once your domain is connected:

```bash
cat /srv/swif/swif-web/.swif/host-link.txt
```

**Treat it like a password.** Whoever uses it first becomes the host, so don't share it or paste it to your AI. It works once, for a week. If you run the setup again before you've used it, the file has a new link and the old one stops working. If it runs out or you lose it, [make a new one](#make-a-new-host-link).

## 4. Connect your domain

This uses a Cloudflare Tunnel, which is free. Your server calls Cloudflare, so you don't have to open anything to the internet.

Install Cloudflare's program:

```bash
mkdir -p --mode=0755 /usr/share/keyrings
curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg -o /usr/share/keyrings/cloudflare-main.gpg
echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
apt-get update && apt-get install -y cloudflared
```

Sign in. It prints a long link. Open it in the browser on your own computer, sign in to Cloudflare, choose your domain and say yes. Then come back to this window:

```bash
cloudflared tunnel login
```

Make the tunnel. It should say it created one:

```bash
cloudflared tunnel create --credentials-file /root/.cloudflared/swif.json swif
```

Write its settings. Paste all of it at once:

```bash
ID=$(grep -o '"TunnelID":"[^"]*' /root/.cloudflared/swif.json | cut -d'"' -f4)
cat > /root/.cloudflared/config.yml <<END
tunnel: $ID
credentials-file: /root/.cloudflared/swif.json
ingress:
  - hostname: example.com
    service: http://127.0.0.1:8787
  - hostname: "*.example.com"
    service: http://127.0.0.1:8787
  - service: http_status:404
END
```

Point your domain at it, and keep it running after a restart:

```bash
cloudflared tunnel route dns swif example.com
cloudflared tunnel route dns swif "*.example.com"
cloudflared service install
```

**It worked when** both of these show `{"ok":true}` in your browser:

- `https://example.com/healthz`
- `https://test.example.com/healthz`

On a new domain, the certificate can take from 15 minutes to a day. Until then your browser says the connection isn't secure, or doesn't open the page.

Leave port 8787 closed to the internet. The tunnel is the only way in that swif needs.

## 5. Start your group

1. Open the host link from step 3.
2. Name your group, pick a picture for it and choose the button that starts it.
3. Add your name, your email and a new password of at least 8 characters, and choose **Create account**. That's how you get back in.
4. swif asks if people you invite can start groups of their own. They'd run on your server. **No** is already picked, and you can change it later in Settings, under **Host**.

**It worked when** you see your empty library.

## 6. Share your first app

It has to be something that runs in a web browser. Phone apps and `.exe` files won't work.

Choose **Share something**. There are two ways:

- **With your coding AI:** choose **Copy the message** and paste it into Claude Code, Codex or a similar AI, in the project you made. Your AI gives you a short code. Type it into swif to let your AI in. swif shows you the app before it's shared. It leaves out files that look private or that the app doesn't use, but it can't catch everything, so look at **See the files** first. To keep a file out for good, ask your AI to put it under `leave` in `swif.json`.
- **With a link:** paste the address of a website, or of a public project on GitHub. For a GitHub project, swif makes its own copy and runs that.

Made it in a chat like ChatGPT? Ask it for the whole app as one `.html` file, save that in a new folder, and use the first way from there.

If the app saves things, such as whose turn it is, you choose if everyone shares one save or each person has their own.

## 7. Invite your friends

1. Choose **Invite friends** and type their names.
2. Send each person their own link. It lets one person in, and works for seven days.

They open it in their browser, choose **I'm new here** and check their name. To get back in from another browser or computer, they add an email and password in Settings.

Once they've joined, you can also share an app with only some of them.

**You're done when** a friend opens your app. Next, [turn on the second backup](#back-it-up), so you don't lose everything if the server breaks.

## Looking after it

These all run on the server, so connect to it first, like in step 2.

### Update swif

New versions are on [GitHub](https://github.com/swif-games/swif). What people saved isn't touched, and swif is away for a few seconds while it restarts.

```bash
cd /root/swif && git pull && bash deploy/host.sh
```

**It worked when** it ends with "swif is up" again.

Do this every month or so, even without a new version. It also brings the security fixes for Node and for what apps run on. Ubuntu puts in its own, and this brings the rest:

```bash
apt-get update && apt-get upgrade -y
```

### Back it up

swif makes a backup every day and keeps the last 14. They're on the same server, so if you lose the server, you lose them too. Keep a second, locked copy at Cloudflare R2:

1. In Cloudflare, open R2 and make a bucket. It has a free amount, but may ask for a card.
2. On the R2 page, find where to manage API tokens and make one. Choose **Object Read & Write**, for that bucket only. Keep the access key ID and secret access key it shows you, because it only shows them once. Your account ID is on the R2 page.
3. Run this yourself and answer its questions:

```bash
swif-web away on
```

The copies are locked with a key. **Without it nobody can open them, you included.** This shows it. Save it somewhere that isn't the server, and don't paste it to your AI:

```bash
cat /srv/swif/swif-web/.swif/keys/backup.key
```

Send the first copy now:

```bash
swif-web backup /srv/swif/swif-web/backups
swif-web away now /srv/swif/swif-web/backups
```

**It worked when** it says "the newest opens". After that, a copy goes every day.

### Bring it back on a new server

You need the second backup from above, and its key.

If the old server still works, make one last copy on it, then turn it off so nobody saves something that gets left behind:

```bash
systemctl stop swif-web
swif-web backup /srv/swif/swif-web/backups
swif-web away now /srv/swif/swif-web/backups
systemctl disable --now swif-web cloudflared
```

On the new server, do steps 2 and 3. Then put the key back. This opens an empty file. Paste the key, press Ctrl and O, Enter, then Ctrl and X:

```bash
mkdir -p /srv/swif/swif-web/.swif/keys
nano /srv/swif/swif-web/.swif/keys/backup.key
```

Fetch the copy. It asks the same questions as when you turned it on:

```bash
chown -R swif-web: /srv/swif/swif-web/.swif
swif-web away get /srv/swif/swif-web/fetched
```

Swap it in for the new, empty swif:

```bash
systemctl stop swif-web
cd /root/swif && /opt/node/bin/node deploy/take.mjs /srv/swif/swif-web/fetched /srv/swif/swif-web
chown -R swif-web: /srv/swif/swif-web
systemctl start swif-web
```

It says how many people, groups and apps it took. What apps had saved goes back in by itself when swif starts. Whoever was the host still is, so you don't need the new server's host link.

Last, do step 4 again with two changes. In Cloudflare, open Networking, then Tunnels, and remove the old one called `swif` before you make the new one. And add `-f` after `dns` in the two lines that point your domain.

### Somebody forgot their password

This makes a link that lets them choose a new one. It works once, for a day. `swif-web people` shows everybody's names.

```bash
swif-web forgot "Their name"
```

This shows the link. Send it only to them, and don't paste it to your AI:

```bash
cat /srv/swif/swif-web/.swif/sign-in-link.txt
```

### Make a new host link

For when you lost yours, it ran out, or somebody else should run this swif:

```bash
swif-web host
```

The link before it stops working. This shows the new one:

```bash
cat /srv/swif/swif-web/.swif/host-link.txt
```

If there's a host already, they stay the host until somebody uses the new link. If that person already has an account, swif asks them to choose **Yes, I'm the host**. If they're new, they start a group with it. `swif-web people` shows who the host is.

### Turn on swif's AI features

They're optional, and off until you bring a key of your own. They write descriptions and patch notes, draw covers, and look through an app for anything suspicious. Your own coding AI works without them.

The key can be from any one of these companies. You pay them for what the features use, separately from any Claude, ChatGPT or Gemini plan you have. If you don't have a favorite, take Anthropic. It's the one we use. We haven't tried the other two with a real key yet.

| Company | Its AI | Where you make a key |
|---|---|---|
| Anthropic | Claude | [platform.claude.com](https://platform.claude.com) |
| OpenAI | GPT | [platform.openai.com/api-keys](https://platform.openai.com/api-keys) |
| Google | Gemini | [aistudio.google.com/apikey](https://aistudio.google.com/apikey) |

**With OpenAI,** buy some credit before you make the key, and let the key do everything (**All** permissions). OpenAI asks that personal data about children under 13 isn't sent to it, so don't choose it for a swif that young children use.

**With Google,** turn on billing for the key. Without it, Google may use the code swif reads to improve its products, and people there may see it. If any of your friends are in the EU, Norway, Iceland, Liechtenstein, Switzerland or the UK, Google's terms only allow the paid version. They also say it's for professional or business use, and not for anything people under 18 are likely to use. So don't choose it for a swif that children use.

1. Make an account there, set up how you pay, and make an API key.
2. Run this yourself, paste the key and press Enter. It doesn't show what you paste, and it may ask which company the key is from. Your AI can help with everything here except this line, because the key is only for you:

```bash
swif-web ai on
```

swif then asks each model one tiny question, to see that the key works. That costs far less than a cent. If something's wrong, such as no credit, it says what.

**It worked when** it says "AI features are on" and names the company. They show up in swif straight away. To do its job, swif sends that company code from the app it's looking at. OpenAI also gets a scrambled code for the person it's for, never a name or an email address. Anybody in your groups can turn the features off for themselves in Settings.

swif stops at $5 a month for everybody together, and $1 for each person. It sets aside the most a question could cost before it asks, so a big app with an expensive model may be turned away a little before that. To change the limits, say how many dollars:

```bash
swif-web ai month 20
swif-web ai each 2
```

Each job can use a different model. These are the ones it starts with, and what we'd pick:

| Job | Anthropic | OpenAI | Google |
|---|---|---|---|
| `words`: descriptions and patch notes | `claude-haiku-5-5` | `gpt-6-luna` | `gemini-3.5-flash-lite` |
| `review`: looking for anything suspicious | `claude-sonnet-5-6` | `gpt-6-luna` | `gemini-3.5-flash-lite` |
| `cover`: drawing a cover | `claude-sonnet-5-6` | `gpt-6.1-terra` | `gemini-helium` |

Words are short and simple, so a small, cheap model is enough. Drawing is the hardest job, so it gets a bigger one.

For a review, swif first searches all of the app's code itself. The AI starts with every place that does something that matters, like sending things somewhere or asking for a password. If there are more than fit, the review says so. With Anthropic it can also search and read the rest of the code before it answers. On the apps we made up to test this, `claude-sonnet-5-6` missed less than `claude-haiku-5-5`, for about 5 cents a review of a big app instead of less than one. swif also picks how hard the model thinks, so there's nothing to set: low was enough for Sonnet, and Haiku gets medium. With OpenAI and Google it answers from what it starts with. We haven't tested reviews with those two, and picked their models by price and what the companies say about them.

A review is a second pair of eyes, not a lock. It can miss things, and when it can't run, because the company is down or the month's dollars are used up, updates go out without it. To see everything first yourself, set people in your group to "Ask to share".

You can pick another model for any job. A bigger one costs more for the same work. To have cheaper reviews with Anthropic, for example:

```bash
swif-web ai review claude-haiku-5-5
```

If you turned AI on before reviews worked this way, yours still uses the model it had. With Anthropic, `swif-web ai review claude-sonnet-5-6` changes it.

To change companies, run `swif-web ai on` again with the new key. Your limits stay, and it starts with that company's models.

`swif-web ai` shows which models it uses, which others you can pick and what's been spent, and `swif-web ai off` turns the features off and forgets the key. If the features stop working later, `journalctl -u swif-web -n 50 --no-pager` shows the reason the company gave.

### Make your own app

Your friends can use swif in any browser. If you'd like it in a window of its own, you can build an app that opens yours, for Windows, Linux or Mac. The Mac one has been tried on a Mac with an Apple chip, and not yet on one with an Intel chip.

This part is on your own computer, not on the server. You build the Windows app on Windows, the Linux app on Linux and the Mac app on a Mac. Install these first:

- [Git](https://git-scm.com/downloads) and [Node](https://nodejs.org) 24 or newer
- [Rust](https://rustup.rs)
- **On Windows,** [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/), with **Desktop development with C++** ticked
- **On Linux or a Mac,** what [this list](https://github.com/swif-games/swif/blob/HEAD/desktop/README.md) says for yours

It all takes about 10 GB of disk. Open a new terminal (PowerShell on Windows), so it knows about what you just installed, and run these, one line at a time. The last one can take ten minutes or more the first time:

```bash
git clone https://github.com/swif-games/swif
cd swif/desktop
npm install
node release.mjs --site https://example.com
```

If Windows says running scripts is disabled, [do this](#windows-says-running-scripts-is-disabled).

**It worked when** it says which folder the app is in. Under that are two lines that put it on your server. Put your server's IP address in place of `your-server` in both, and run them.

If you sign in to your server with another name than `root`, like `ubuntu`, do it this way. On your own computer, with the folder it told you:

```bash
scp -r "the folder" ubuntu@your-server:desktop.new
```

Then on the server, after `sudo -i`:

```bash
cd /srv/swif/swif-web && mkdir -p desktop && mv -f /home/ubuntu/desktop.new/* desktop/
rmdir /home/ubuntu/desktop.new && chown -R swif-web: desktop
```

Your friends can then get it at `https://example.com/download`, or in Settings. swif also offers it to anybody who joins in a browser. The page gives each of them the one for their computer. The first time, their computer asks if they trust it, because it doesn't know who made it. The page says what to choose.

The app shows whatever your server has, so updating swif doesn't mean building it again. If the app itself gets better, do it over: `git pull`, the last line, and the two lines it prints. Everybody's app then updates itself.

That needs the files it made the first time, in the folder called `.swif/keys` in your user folder. Keep a copy of them somewhere safe, and never share them. To build on a second computer, copy them there first.

### Turn it off

Nothing is lost. To turn it back on, use the same line with `enable` in place of `disable`.

```bash
systemctl disable --now cloudflared swif-web swif-box
```

You still pay for the server until you close it at the company you rent it from. Closing it there does erase everything on it.

## If something goes wrong

### Windows says running scripts is disabled

A new Windows computer often stops `npm` in PowerShell. Add `.cmd` to it: `npm.cmd install`, `npx.cmd vite build`, `npm.cmd start`. You don't have to change any setting.

### "Could not get lock"

A new server is still putting in its own updates. Wait five minutes and run the command again.

### The setup stopped with an error

Do the last two lines of step 3 again. It's safe to run as often as you like, and it carries on from where it was.

If it says the part that runs people's apps isn't up, swif itself works, and so do pages and games. The lines above that say what's wrong.

If it stops in the same place, copy the last 20 lines. Give them to your AI, or [ask on GitHub](https://github.com/swif-games/swif/issues).

### The page doesn't open

Ask the server if swif is running:

```bash
curl http://127.0.0.1:8787/healthz
```

- **If it says `{"ok":true}`,** swif is fine and the tunnel isn't. Run `systemctl status cloudflared --no-pager`.
- **If it doesn't,** run `journalctl -u swif-web -n 50 --no-pager`.

Give what it prints to your AI, or [ask on GitHub](https://github.com/swif-games/swif/issues).

### The browser says the connection isn't secure

On a new domain, wait up to a day. In Cloudflare, your domain should be active, and so should its edge certificate. If both are and it still isn't secure, check that your domain is a whole one, not a name like `swif.example.com`.

### The page only says "Not here."

The domain had a typo when you installed swif. This puts the right one in:

```bash
cd /root/swif && bash deploy/host.sh example.com
```

### swif opens, but apps don't

The `*.` line is missing. Run this, then wait a minute:

```bash
cloudflared tunnel route dns swif "*.example.com"
```

### It says a record with that host already exists

The domain still points to where it did before, such as a website or your domain company's own page. In Cloudflare, open the domain, then DNS, then Records. Delete the ones of type A, AAAA or CNAME whose name is just your domain or starts with `*`. What was there stops working. Then run the line again.

If the record is an old tunnel, adding `-f` after `dns` replaces it too.

### You got interrupted in step 4

Connect to the server again and carry on from the line you were at. If one of them won't run a second time:

- **`cloudflared tunnel login` says you have an existing certificate:** you're signed in already. Go on to the next line.
- **The sign-in link stopped working:** it lasts about ten minutes. Run `cloudflared tunnel login` again for a new one.
- **`cloudflared tunnel create` says there's already a tunnel with that name:** if `ls /root/.cloudflared/swif.json` shows the file, go on to the next line. If it doesn't, and you don't have another swif in the same Cloudflare account, run `cloudflared tunnel delete swif` and make the tunnel again. If you do, that tunnel may be the other one's. Leave it alone, and use another name than `swif` in this step.
- **`cloudflared service install` says "possible conflicting configuration":** it got that far before. Run `systemctl restart cloudflared`. If there's no such service yet, run `cloudflared --config /etc/cloudflared/config.yml service install`.

### You need to change something in step 4

The settings that count are in `/etc/cloudflared/config.yml`, because the last line of step 4 copies them there. Change that file, then run:

```bash
systemctl restart cloudflared
```

### An app with a server part won't start

Run these, and give what they print to your AI, or [ask on GitHub](https://github.com/swif-games/swif/issues):

```bash
systemctl status swif-box --no-pager
journalctl -u swif-box -n 50 --no-pager
```

### I'm locked out

Make yourself a link, like in "Somebody forgot their password", with your own name.

## Try it on your own computer

Only you can open it here, and it's separate from your real swif. Pages and games work. Apps with a server part don't.

You need [Git](https://git-scm.com/downloads) and [Node](https://nodejs.org) 24 or newer. Then, one line at a time:

```bash
git clone https://github.com/swif-games/swif
cd swif
npm install
npx vite build
npm start
```

If Windows says running scripts is disabled, [do this](#windows-says-running-scripts-is-disabled).

The last line prints a link under "Open this to start". Open it in Chrome, Edge or Firefox, and start your group. After that, swif is at `http://swif.localhost:8787`. Invite links only work on this computer.

If it says `EADDRINUSE`, something else on your computer uses that port, or swif is already running in another window. To use another port, start it with `PORT=8790 npm start`, or in PowerShell with `$env:PORT=8790; npm.cmd start`. Its address then has that number in it instead of 8787. Use the same one every time, because the apps you share remember it.

To stop it, press Ctrl and C in the terminal.

**To start it again,** open a terminal in the `swif` folder and run `npm start`.

**Everything you put in it** is in the folder called `data`, inside `swif`. To start over with an empty swif, stop it and delete `data`. To get rid of it all, delete the whole `swif` folder. Neither can be undone.

### Move it to a real server

Your group, your apps and your sign-in can come along. Do steps 1 to 4 of this guide first, but don't open the new host link. swif only takes this in while nobody uses it yet, and you stay the host.

When the new one is up, stop swif on your computer, so nothing you do there gets left behind. In the `swif` folder, put it all in a folder called `to-server`:

```bash
node server/admin.ts backup to-server
```

On the server, make sure there isn't an older copy in the way:

```bash
rm -rf /root/to-server
```

Then copy the folder there, from your own computer. If you sign in with another name than `root`, copy it to `to-server` in your own folder there, and use that place in the lines after it:

```bash
scp -r to-server root@203.0.113.10:/root/to-server
```

On the server, put it in:

```bash
systemctl stop swif-web
cd /root/swif && /opt/node/bin/node deploy/take.mjs /root/to-server /srv/swif/swif-web
chown -R swif-web: /srv/swif/swif-web
systemctl start swif-web
```

If it says somebody already uses the swif in that folder, the host link was opened. If there's nothing in the new one you want to keep, put its database aside and run those four lines again:

```bash
cd /srv/swif/swif-web && mkdir -p before && mv swif.db* before/
```

**It worked when** it says how many people, groups and apps it took, and you can sign in at `https://example.com` with the email and password you used on your computer. Everybody's account is in those two `to-server` folders, so then delete both. Invite links you made before point at your computer, so send new ones.

The projects you shared still talk to your own computer, and your AI's notes in them still say that swif can't run a server part. For each one, open your new swif, choose **Copy the message**, and paste it to your AI in that project with this above it:

```text
My swif moved. Download swif.mjs again from the new address below, over the old one, and replace .swif/steps.md with these new steps. Don't touch .swif/project.json, so it stays the same app.
```

The next time it sends an update, swif asks if you want to let it in again, with a new code from your AI. It's still the same app, with its older versions.
