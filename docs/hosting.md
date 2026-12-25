# Running swif on a server

The short version, for people who know their way around a server. [Set up your own swif](getting-started.md) has every step.

One Linux server is enough to start: Ubuntu 24.04, an Intel or AMD processor (not ARM), 4 GB of memory or more, 60 GB of disk.

## Set it up

1. **A domain.** swif needs the domain itself and everything under it: `example.com` and `*.example.com`. Use a whole domain rather than something like `swif.example.com`, because Cloudflare's free certificate only covers one level down.

   **A second one for the apps is safer**, and you can add it now or later. An app under swif's own domain can set cookies there, and one made to do harm could use that to get in the way of people signing in. On a domain of their own, apps can't touch swif's cookies at all. If only people you know well share things, one domain works too, but an app could still leave so many cookies that somebody can't open swif until they clear them.
2. **The server.** Get this project onto it, then as root:

   ```bash
   bash deploy/host.sh example.com
   ```

   With a second domain for the apps, give both: `bash deploy/host.sh example.com example-apps.com`.

   It installs what it needs, makes two services (`swif-web`, and `swif-box`, which runs people's code sealed off), starts them and checks that both answer. If the server has to restart in between, it says so.

   **Use a server that's only for swif.** The script replaces what's in `/opt/node`, unless that's the version of Node it needs, and installs Ubuntu's own Docker package (`docker.io`), which can replace a Docker you already have.

   Run it again after pulling a new version, and it updates. It doesn't need the domain then. With another domain, it moves there, and so do the apps. What people saved isn't touched, and neither are settings you added in `/etc/swif`.

   Keeping each app to its room needs `quota_v2`, which Ubuntu's kernel for rented servers leaves out. The script gets it from Ubuntu's own packages. A company's own kernel may not have it, and then it says so and stops.
3. **The way in.** swif only listens on the server itself. Put a [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) in front, with `example.com` and `*.example.com` both going to `http://127.0.0.1:8787`. If the apps have a domain of their own, it's `*.example-apps.com` as well. Don't open the port to the internet: swif believes what Cloudflare says about who's asking.
4. **The host.** The script leaves a link in `/srv/swif/swif-web/.swif/host-link.txt`. Whoever uses it first becomes the host, who starts the first group and decides if people they invite can start groups too. Until then nobody can. It works once, for a week. `swif-web host` makes a new one.

`swif-web` is the same as `node server/admin.ts`: `swif-web people`, `swif-web host`, `swif-web ai on`, `swif-web email on`, `swif-web away on`.

`swif-web ai on` turns on swif's AI features with a key of your own from Anthropic, OpenAI or Google. It keeps the key locked, and stops at $5 a month, or $1 for each person, until you say otherwise: `swif-web ai month 20`, `swif-web ai each 2`.

Each job can use another model, like `swif-web ai review claude-sonnet-5-6`. [What we'd pick](getting-started.md#turn-on-swifs-ai-features) for each is in the full guide.

To give your friends an app for Windows, Mac or Linux that opens your swif, see [desktop/README.md](../desktop/README.md#one-for-your-own-swif).

## Settings you can change

They go in `/etc/swif/swif-web.env`, one on each line, like `SWIF_GROUP_SIZE=50`. Then run `systemctl restart swif-web`.

| Setting | Without it | What it does |
|---|---|---|
| `SWIF_GROUP_SIZE` | `250` | How many people fit in a group. If a group already has more, nobody has to leave. |
| `SWIF_ROOM_APPS` | `1000000000` | How many bytes each person's apps can take up |
| `SWIF_ROOM_SAVED` | `500000000` | How many bytes each person's apps can save |
| `SWIF_IP_HEADER` | `cf-connecting-ip` | The header where whatever is in front writes each visitor's address. See [Something else than Cloudflare](#something-else-than-cloudflare). |
| `SWIF_APPS` | your address | A separate domain for the apps, like `example-apps.com`, which is safer (see step 1). It needs its own `*.` line in the tunnel. `bash deploy/host.sh example.com example-apps.com` sets it too. Apps that are already there move to it. |

## Move an existing swif

On the old computer, take a backup last thing and stop it, so nobody saves something that gets left behind. On the new one, after step 2:

```bash
systemctl stop swif-web
/opt/node/bin/node deploy/take.mjs <backup folder> /srv/swif/swif-web
chown -R swif-web: /srv/swif/swif-web
systemctl start swif-web
```

What apps with a server part had saved goes back in when swif starts, before anybody can open them. Whoever was the host still is. If there wasn't one, the new server's host link keeps working. A new domain is fine: every app moves to it when swif starts.

If the old computer is gone, `swif-web away get <folder>` brings the backup from the other place first. It needs `backup.key`.

## Go back to an earlier day

This puts everything back as it was on one day, on the same server. What's been saved since then goes. The database from just before is kept, in `before`.

```bash
systemctl stop swif-web
cd /srv/swif/swif-web && mkdir -p before && mv swif.db* before/
/opt/node/bin/node /root/swif/deploy/take.mjs backups . 2027-01-31
chown -R swif-web: . && systemctl start swif-web
```

## Keep it healthy

- `curl http://127.0.0.1:8787/healthz` says `{"ok":true}`.
- `journalctl -u swif-web -f` and `journalctl -u swif-box -f` are the logs.
- Backups go to `/srv/swif/swif-web/backups` every day. That's the same disk, so turn on `away` too. They have `values.key` in them, which opens the private values people gave their apps, so keep them as safe as the server. Uploads are never taken out of a backup, so a file somebody shared by mistake stays in `blobs` there after it's gone from swif. What's in `/etc/swif` and the desktop app's files aren't in them.
- `swif-web restore <app> <file>` puts back what one app's server part had saved, from `apps` in that folder. What it had a moment ago is kept too.
- Ubuntu puts security updates in by itself. gVisor and Docker come through `apt` as well. Node and the images that apps run on don't: they get their security fixes when you run `bash deploy/host.sh` again, so do that every month or so.

One server is one place to fail. That's fine for a few groups of friends. The next step after that is a second server for the box, over a private network. On that one, set `SWIF_BOX_BIND` to its private address in `/etc/swif/box.env`. On swif's, set `SWIF_BOX` to `http://` and that address, and give both the same `SWIF_BOX_KEY`. Keep the line `SWIF_BOX_RUNTIME=runsc`, which is gVisor: the box won't start without it. The connection isn't encrypted, so let nothing else reach it. We haven't tried this ourselves yet.

## Something else than Cloudflare

Any proxy works if it does all of this:

- It has a certificate for `example.com` and `*.example.com`, and sends both to `http://127.0.0.1:8787`.
- It passes on the `Host` header as it came, and lets WebSockets through.
- It lets a request be 100 MB.
- It sends `http://` on to `https://`.
- It writes the visitor's address into a header itself, over whatever the visitor put there.

Then change two lines in `/etc/swif/swif-web.env`, and run `systemctl restart swif-web`:

1. Take out `SWIF_TUNNEL=1`. The script always puts it there, and it makes swif believe a header called `cf-connecting-ip`. Only Cloudflare writes that one. Any other proxy passes on whatever a visitor wrote in it.
2. Add `SWIF_IP_HEADER=x-forwarded-for`, or the name of the header your proxy writes. swif takes the last address in it.

Get both right. With only the first, swif takes everybody for the same person, and a few wrong passwords lock everybody out. With neither, a visitor can say they're somebody else each time, and keep guessing passwords.

Caddy writes `x-forwarded-for` by itself. In nginx, it's `proxy_set_header X-Forwarded-For $remote_addr;`.

## What it does to the server

- **Programs:** Ubuntu's `docker.io`, `nftables` and a few small ones, gVisor from its own package source, and Node in `/opt/node`.
- **Its own files:** `/opt/swif`, `/opt/swif-web`, `/etc/swif`, `/usr/local/bin/swif-web`, and the services `swif-web` and `swif-box`.
- **A disk in a file:** `/var/swif.img`, up to 40 GB, that only root can read, opened at `/srv/swif` through a line in `/etc/fstab`. Everything people save is on it, and so are the daily backups.
- **Network:** swif on `127.0.0.1:8787` and `swif-box` on `127.0.0.1:8785`. Apps get a Docker network of their own, `10.213.0.0/16`, that can only reach port 3128 on the server. That's a table called `swif213` in nftables. `swif-box` makes it when it starts, and looks every five seconds if it's still there and unchanged. If you reload your firewall and it goes, `swif-box` stops every app, puts it back, and says so in its log. To not wait for that minute, run `systemctl restart swif-box`.
- **As root:** the setup script, with `npm ci` and the build, and `swif-box`, because it starts containers. `swif-web`, the part people reach, has a user of its own and can only write to its own folder.

To take it all off, erase the server. That's why it should be one that's only for swif.

## What leaves the server

swif sends nothing to the people who make it. What does leave:

- **Cloudflare** carries all traffic, and can read it on the way.
- **AI features**, if you turn them on, send an app's code to the company you chose.
- **Email**, if you turn it on, goes out through Cloudflare, with the person's address.
- **The second backup**, if you turn it on, goes to Cloudflare R2, locked with a key only you have.
- **GitHub** gets asked for a project when somebody shares one from there.
- **Server parts** can reach the addresses their app lists, and get their packages from npm or PyPI.

## How much it holds

- **Memory:** up to 16 server parts run at once, each with up to 320 MB. One that nobody uses for 10 minutes stops until somebody opens it again. If they need more than your server has, lower the number: `SWIF_BOX_MOST=8` in `/etc/swif/box.env`, then `systemctl restart swif-box`.
- **Disk:** `df -h /srv/swif` says how full it is. Apps can't have the last 2 GB, and backups of what they saved stop at 1 GB, so swif itself can go on saving. Before that, the code of apps that nobody is using makes way. It comes back by itself when somebody opens them. An app's packages can take 400 MB, or whatever `SWIF_BOX_PACKS` in `/etc/swif/box.env` says, in bytes. To make it bigger, here 80 GB:

  ```bash
  systemctl stop swif-web swif-box
  umount /srv/swif
  truncate -s 80G /var/swif.img && e2fsck -fp /var/swif.img && resize2fs /var/swif.img
  mount /srv/swif
  systemctl start swif-box swif-web
  ```
