#!/bin/bash
# Turns a fresh Ubuntu 24.04 server into a swif of its own. As root, from this project's folder:
#   bash deploy/host.sh example.com
# With a second domain of yours for the apps, which is safer when people you don't know well can share things:
#   bash deploy/host.sh example.com example-apps.com
# Run it again after pulling a new version, and it updates: bash deploy/host.sh. With another domain, it moves there.
# A second domain can be added later the same way, and the apps move to it.
# Nothing people have saved is touched, and neither are settings somebody added in /etc/swif.
set -euo pipefail
NAME=${NAME:-swif-web}; env=/etc/swif/$NAME.env
[ "$(id -u)" = 0 ] || { echo "Run it as root."; exit 1; }
had() { [ ! -s "$env" ] || sed -n "s/^$1=//p" "$env" | tail -1; }
was=$(had SWIF_SITE); was=${was#https://}; SITE=${1:-$was}; SITE=${SITE,,}; PORT=$(had PORT | grep . || echo "${PORT:-8787}")
[ -n "$SITE" ] || { echo "Say where it lives: bash deploy/host.sh your-domain.com"; exit 1; }
wasapps=$(had SWIF_APPS); APPS=${2:-$wasapps}; APPS=${APPS,,}
for d in "$SITE" ${APPS:+"$APPS"}; do [[ "$d" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]*[a-z0-9]$ ]] || { echo "That isn't a domain: $d"; exit 1; }; done
# To a browser, anything under swif's own domain is still swif's, so it has to be another one. Only what's asked for now: a setting somebody made themselves stays.
if [ -n "${2:-}" ] && { [ "$APPS" = "$SITE" ] || [[ "$APPS" == *".$SITE" || "$SITE" == *".$APPS" ]]; }; then echo "Apps need a domain that has nothing to do with $SITE, like example-apps.com."; exit 1; fi
from=$(cd "$(dirname "$0")/.." && pwd); data=/srv/swif/$NAME; to=/opt/$NAME; export PATH=/opt/node/bin:$PATH
[ -n "${WEB_ONLY:-}" ] || bash "$from/box/setup.sh"
echo "Building the pages."; (cd "$from" && npm ci --no-audit --no-fund --no-update-notifier --loglevel=error && npx vite build --logLevel error)
id "$NAME" >/dev/null 2>&1 || useradd --system --home-dir "$data" --shell /usr/sbin/nologin "$NAME"
mkdir -p /etc/swif "$data/backups"; chmod 700 /etc/swif; chown -R "$NAME:" "$data"; chmod 700 "$data"

# The part that runs people's code, with a secret only it and swif have.
if [ -z "${WEB_ONLY:-}" ]; then
  [ -s /etc/swif/box.env ] || (umask 077; printf 'SWIF_BOX_KEY=%s\nSWIF_BOX_PORT=8785\nSWIF_BOX_NET=213\nSWIF_BOX_DATA=/srv/swif/live\nSWIF_BOX_RUNTIME=runsc\n' "$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')" > /etc/swif/box.env)
  # It won't start without knowing what to seal apps with.
  grep -q '^SWIF_BOX_RUNTIME=.' /etc/swif/box.env || { sed -i '$a\' /etc/swif/box.env; echo "SWIF_BOX_RUNTIME=runsc" >> /etc/swif/box.env; }
  mkdir -p /opt/swif /srv/swif/live; chmod 700 /srv/swif/live; cp -r "$from/box" /opt/swif/; echo '{"type":"module"}' > /opt/swif/package.json
  sed 's/\r$//' "$from/box/swif-box.service" > /etc/systemd/system/swif-box.service
fi
if [ ! -s "$env" ]; then (umask 077
  { echo "PORT=$PORT"; echo "SWIF_DATA=$data"; echo "SWIF_SITE=https://$SITE"; echo "SWIF_BACKUP=$data/backups"; [ -n "${TUNNEL-1}" ] && echo "SWIF_TUNNEL=1"
    [ ! -s /etc/swif/box.env ] || { echo "SWIF_BOX=http://127.0.0.1:8785"; grep '^SWIF_BOX_KEY=' /etc/swif/box.env; }; } > "$env.new"; mv "$env.new" "$env")
elif [ "$SITE" != "$was" ]; then sed -i '/^SWIF_SITE=/d' "$env"; echo "SWIF_SITE=https://$SITE" >> "$env"; echo "It was at ${was:-no address}, and moves to $SITE."; fi
if [ "$APPS" != "$wasapps" ]; then sed -i -e '/^SWIF_APPS=/d' -e '$a\' "$env"; echo "SWIF_APPS=$APPS" >> "$env"; echo "Apps live at *.$APPS from now on."; fi

mkdir -p "$to/src"; for d in server dist src/lib; do mkdir -p "$to/$d.new"; cp -r "$from/$d/." "$to/$d.new/"; rm -rf "${to:?}/$d.old"; if [ -d "$to/$d" ]; then mv "$to/$d" "$to/$d.old"; fi; mv "$to/$d.new" "$to/$d"; done
echo '{"type":"module","private":true}' > "$to/package.json"
# It can write to its own data and nothing else on this computer.
cat > "/etc/systemd/system/$NAME.service" <<U
[Unit]
Description=swif, at https://$SITE
After=network-online.target
Wants=network-online.target
RequiresMountsFor=/srv/swif
[Service]
User=$NAME
EnvironmentFile=/etc/swif/$NAME.env
Environment=NODE_NO_WARNINGS=1
WorkingDirectory=$to
ExecStart=/opt/node/bin/node $to/server/main.ts
Restart=always
RestartSec=2
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=$data
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
CapabilityBoundingSet=
UMask=0077
[Install]
WantedBy=multi-user.target
U
# node server/admin.ts, as the right user and with the right settings.
cat > "/usr/local/bin/$NAME" <<U
#!/bin/bash
set -a; . /etc/swif/$NAME.env; set +a; export HOME=$data NODE_NO_WARNINGS=1
exec setpriv --reuid=$NAME --regid=$NAME --clear-groups /opt/node/bin/node $to/server/admin.ts "\$@"
U
chmod 755 "/usr/local/bin/$NAME"
systemctl daemon-reload; [ -n "${WEB_ONLY:-}" ] || { systemctl enable -q swif-box; systemctl reset-failed swif-box; systemctl restart swif-box; }
systemctl enable -q "$NAME"; systemctl restart "$NAME"
up=; for k in $(seq 40); do curl -fsS -m 2 "http://127.0.0.1:$PORT/healthz" >/dev/null 2>&1 && { up=1; break; }; sleep 0.5; done
[ -n "$up" ] || { journalctl -u "$NAME" -n 20 --no-pager >&2; echo "swif didn't start. The lines above say why."; exit 1; }

# The box, asked the way swif asks it, so this says the two get along and not only that something is there.
box=$(had SWIF_BOX)
if [ -n "$box" ]; then
  up=; echo "Starting the part that runs people's apps. The first time takes a few minutes."
  for k in $(seq 300); do
    curl -fsS -m 2 -H @<(echo "x-box-key: $(had SWIF_BOX_KEY)") "$box/ok" >/dev/null 2>&1 && { up=1; break; }
    [ -n "${WEB_ONLY:-}" ] || [ "$(systemctl show -p NRestarts --value swif-box)" -lt 10 ] || break; sleep 2
  done
  [ -n "$up" ] || { journalctl -u swif-box -n 20 --no-pager >&2; echo "swif itself is up, but the part that runs people's apps isn't. The lines above say why."; exit 1; }
fi
"/usr/local/bin/$NAME" host first
echo "swif is up on 127.0.0.1:$PORT. Point https://$SITE and https://*.${APPS:-$SITE} at it. See docs/hosting.md."
[ -n "$APPS" ] || echo "Apps are safer on a domain of their own: bash deploy/host.sh $SITE your-other-domain.com. You can do that now or later. docs/hosting.md says why."
