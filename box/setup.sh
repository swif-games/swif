#!/bin/bash
# Makes a fresh Ubuntu ready to run the box. Safe to run again. As root, in a Linux that's only for this.
set -euo pipefail
NODE=${NODE:-24}
[ "$(uname -m)" = x86_64 ] || { echo "swif needs a server with an Intel or AMD processor. This one is $(uname -m)."; exit 1; }
# In WSL on a Windows PC: none of Windows' drives or programs in here, and no other way in. This replaces /etc/wsl.conf.
grep -qi microsoft /proc/version && cat > /etc/wsl.conf <<'C'
[boot]
systemd=true
[automount]
enabled=false
mountFsTab=true
[interop]
enabled=false
appendWindowsPath=false
[user]
default=nobody
C
true
export DEBIAN_FRONTEND=noninteractive
# A new server is often still putting in its own updates, so this waits its turn.
get() { apt-get -qq -o DPkg::Lock::Timeout=600 install -y "$@" >/dev/null; }
fresh() { for k in $(seq 60); do apt-get -qq update && return; echo "Trying again in ten seconds."; sleep 10; done; return 1; }
fresh; get docker.io nftables quota e2fsprogs xz-utils curl ca-certificates kmod
# Keeping each app to its room needs quota_v2, a part of Ubuntu's kernel that rented servers often leave out. The first package has it
# for the kernel that's running, the second brings it along with every new one. WSL's own Linux has it built in.
if ! grep -qi microsoft /proc/version && [ "$(modinfo -n quota_v2 2>/dev/null)" != "(builtin)" ]; then
  k=$(uname -r); kind=${k##*-}; next=linux-modules-extra-$kind
  if [ "$kind" = generic ]; then next=linux-image-generic; dpkg -l 'linux-image-*-hwe-24.04' 2>/dev/null | grep -q ^ii && next=linux-image-generic-hwe-24.04; fi
  dpkg -s linux-firmware >/dev/null 2>&1 || next="$next linux-firmware-minimal"
  echo "Getting the part of Linux that keeps each app to its room."
  get "linux-modules-extra-$k" || true; get --no-install-recommends $next || true
  if ! modprobe quota_v2 2>/dev/null; then
    if ls /lib/modules/*/kernel/fs/quota/quota_v2.ko* >/dev/null 2>&1; then echo "Almost there. The server has to restart into its new Linux first: type reboot, wait a minute, connect again, and run this again."
    else echo "This server's Linux ($k) has no quota_v2, which swif needs, and Ubuntu has no package with it. Rent one that runs Ubuntu 24.04 with Ubuntu's own kernel, and try again there."; fi
    exit 1
  fi
fi
# The newest Node of this kind, every time this runs, since that's how its security fixes get here. The one that's here is only replaced by one that starts.
node_() {
  local at=https://nodejs.org/dist/latest-v$NODE.x t=$1 f
  curl -fsSL --connect-timeout 20 --retry 2 -o "$t/sums" "$at/SHASUMS256.txt" && f=$(grep -m1 -oE "node-v[0-9.]+-linux-x64\.tar\.xz" "$t/sums") || return 1
  [ "$f" != "node-$have-linux-x64.tar.xz" ] || return 0
  curl -fsSL --connect-timeout 20 --retry 2 -o "$t/$f" "$at/$f" && (cd "$t" && grep " $f\$" sums | sha256sum -c --quiet -) || return 1
  rm -rf /opt/node.new /opt/node.old && mkdir -p /opt/node.new && tar -xJf "$t/$f" -C /opt/node.new --strip-components=1 && /opt/node.new/bin/node -v >/dev/null || return 1
  if [ -d /opt/node ]; then mv /opt/node /opt/node.old; fi; mv /opt/node.new /opt/node; rm -rf /opt/node.old
}
have=$(/opt/node/bin/node -v 2>/dev/null || true); t=$(mktemp -d)
if ! node_ "$t"; then
  [[ "$have" == v$NODE.* ]] || { echo "Couldn't get Node from nodejs.org. Run this again in a while."; exit 1; }
  echo "Couldn't get the newest Node, so it stays on $have for now. Run this again in a while."
fi
rm -rf "$t"
# What apps save lives on a disk of its own, so it can never fill the computer's own, and each app has a limit the system itself keeps.
# It only gets its name once it's whole, so stopping halfway leaves nothing behind that looks finished.
if [ ! -f /var/swif.img ]; then rm -f /var/swif.img.new; (umask 077; truncate -s "${SIZE:-40G}" /var/swif.img.new); mkfs.ext4 -q -O quota,project -E quotatype=prjquota /var/swif.img.new; mv /var/swif.img.new /var/swif.img; fi
# Everything on that disk is in this one file, whatever the folders inside it say. Every time, because older ones were made readable for everybody here.
chmod 600 /var/swif.img
# nofail: if it ever can't be opened, swif stays off but the server still starts, so somebody can get in and look.
mkdir -p /srv/swif; grep -q /var/swif.img /etc/fstab || echo "/var/swif.img /srv/swif ext4 loop,prjquota,nosuid,nodev,nofail 0 2" >> /etc/fstab
mountpoint -q /srv/swif || mount /srv/swif
chmod 711 /srv/swif; mkdir -p /opt/swif/box /etc/swif; chmod 700 /etc/swif
systemctl enable --now docker >/dev/null 2>&1 || true
# gVisor: a second kernel between each app and this one, so a hole in Linux isn't a way out. Its packages are signed, and apt checks that.
get gnupg
[ -s /usr/share/keyrings/gvisor.gpg ] || curl -fsSL https://gvisor.dev/archive.key | gpg --dearmor -o /usr/share/keyrings/gvisor.gpg
echo "deb [arch=$(dpkg --print-architecture) signed-by=/usr/share/keyrings/gvisor.gpg] https://storage.googleapis.com/gvisor/releases release main" > /etc/apt/sources.list.d/gvisor.list
fresh; get runsc
docker info 2>/dev/null | grep -q " runsc" || { runsc install >/dev/null 2>&1; systemctl reload docker; }
# What apps run on, new again every time too. The same names as in docker.ts. Apps that are running go on with the old one until the box starts again.
image() { local v=; [ ! -s /etc/swif/box.env ] || v=$(sed -n "s/^SWIF_BOX_$1=//p" /etc/swif/box.env | tail -1); echo "${v:-$2}"; }
for i in "$(image NODE node:24-slim)" "$(image PYTHON python:3.13-slim)"; do
  docker pull -q "$i" >/dev/null || echo "Couldn't get the newest $i. If there's one here already, apps stay on that for now. Run this again in a while."
done
docker image prune -f >/dev/null 2>&1 || true
echo "node $(/opt/node/bin/node -v), $(docker --version), $(runsc --version | head -1)"
