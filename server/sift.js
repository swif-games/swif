// What a project never sends, and which of the rest the page people open really uses. swif goes by it when something arrives, and it's written into
// swif.mjs too, so private files stay on the computer they're on. MIT licensed like swif.mjs. Copyright 2026 Darren M, https://opensource.org/license/mit

/** Never anybody's to see: other people's code, history, and what tools and coding AIs keep for themselves, nearly always behind a dot. */
const tools = /(^|\/)(\.(?!(well-known|output|vite)(\/|$))[^/]*|node_modules|__MACOSX|__pycache__|venv)(\/|$)|(^|\/)(Thumbs\.db|desktop\.ini|swif\.mjs|(CLAUDE|AGENTS|GEMINI)(\.local)?\.md)$/i;
/** Files made to hold passwords, keys and settings for one computer, copies of them included. */
const locked = /(^|\/)(\.env[^/]*|([^/]*[._])?env(\.(txt|bak|old|local|json|production|prod|development|dev|staging|test))?|local\.settings\.json|[^/]*firebase-adminsdk[^/]*\.json|kubeconfig(\.(ya?ml|json))?|cookies\.txt|((chrome|google|edge|microsoft|firefox|safari|my)[-_ ])?passwords?([-_ ]?\(?\d+\)?)?\.(txt|csv|xlsx?|ods|numbers|docx?)|([^/]*[-_. ])?credentials?([-_. ][^/]*)?\.(json|ya?ml|toml|ini|txt|xml|conf|cfg|csv)|(my|app|api|aws|prod|production|dev|local|client|server)[-_]secrets?\.(json|ya?ml|toml|ini|txt|xml|conf|cfg|csv)|\.?htpasswd|\.netrc|\.npmrc|id_(rsa|ed25519|ecdsa|dsa)[^/]*|(credentials?|secrets?)([-_ ]?\d{1,3})?(\.(json|ya?ml|toml|ini|txt|xml|conf|cfg|csv|bak|old))*|(client[_-]?secret|service[_-]?account)[^/]*\.(json|ya?ml|txt|bak)|wrangler\.(toml|jsonc?)|(docker-)?compose([.-][^/]*)?\.ya?ml|[^/]+\.local\.([mc]?js|ts|json|ya?ml|toml)|[^/]+\.(pem|p8|ovpn|kubeconfig|key|pfx|p12|ppk|jks|keystore|kdbx?|gpg|asc|tfstate|tfvars)(\.(bak|old|backup|txt|json|\d+))*)$/i;
/** A name without what editors, backups and people add to a copy, so prod.env.backup and "credentials (1).json" count as what they're copies of. */
function first(p) {
  const at = p.lastIndexOf("/") + 1; let n = p.slice(at).slice(0, 300), was;
  do { was = n; n = n.replace(/(\.(bak|bkp|old|backup|orig|save|saved|sav|tmp|temp|swp|swo|new|copy|disabled|off)|[~#]|[._-]\d[\d._-]{0,20})$/i, "").replace(/( ?-? ?\bcopy( ?\(?\d{1,3}\)?)?| ?\(\d{1,3}\))(?=(\.[^./ ]{1,20}){0,3}$)/i, ""); } while (n !== was);
  return p.slice(0, at) + n.replace(/^#/, "");
}
/** Babylon keeps the light of a sky in a .env too. */
const sky = /(^|\/)(textures?|hdris?|skybox(es)?|envmaps?)\/[^./][^/]*\.env$/i;
const isLocked = (p) => !sky.test(p) && (locked.test(p) || locked.test(first(p)));
export const never = { test: (p) => tools.test(p) || isLocked(p) };
export const secret = (p) => isLocked(p) && !tools.test(p.slice(0, p.lastIndexOf("/") + 1));

/** What web pages and games are made of. These go along as they are. */
const web = /\.(x?html?|[mc]?js|css|png|jpe?g|jfif|webp|avif|gif|svg|ico|cur|bmp|tga|dds|ktx2?|basis|hdr|exr|mp3|wav|ogg|oga|opus|m4a|aac|flac|mid|mp4|m4v|webm|ogv|mov|vtt|srt|woff2?|ttf|otf|eot|wasm|glb|gltf|bin|obj|mtl|fbx|dae|ply|stl|vrm|splat|data|mem|pck|atlas|fnt|skel|glsl|vert|frag|wgsl|map|webmanifest)$/i;
/** Fonts and libraries often may only be passed on with these, so they go along if that's what they say inside. */
const terms = /(^|\/)([^/]*[-_. ])?(licen[cs]es?|copying|notices?|ofl|credits)([-_. ][^/]*)?$/i, prose = /(^|\/)[^/]*\.(txt|md|rst)$|(^|\/)[^./]+$/i;
const legal = /permission is hereby granted|redistribution and use|open font license|apache license|mozilla public|general public license|creative commons (attribution|zero|legal)|permission to use, copy/i;
/** swif reads these itself. */
const ours = /^(swif|package|package-lock|tsconfig)\.json$|^(pnpm-lock\.yaml|yarn\.lock)$/;
/** Browsers and hosts ask for these without being told. */
const known = /(^|\/)\.well-known\/|^(favicon\.\w+|apple-touch-icon[^/]*\.png|404\.html|robots\.txt)$/i;
const reads = /\.(x?html?|[mc]?js|css|svg|gltf|webmanifest|atlas|fnt|mtl)$/i, binary = /\.(db|sqlite\d?|zip|7z|rar|tar|gz|br|npy|pkl|pdf|docx?|xlsx?|exe|dll|bank|bundle)$/i, lines = /\.(atlas|mtl|txt|m3u8?|csv|ass)$/i;
const last = (p) => p.slice(p.lastIndexOf("/") + 1), dir = (p) => p.slice(0, p.lastIndexOf("/") + 1), plain = (u) => { try { return decodeURIComponent(u); } catch { return u; } };
/** Macs store é as two letters, and people type it as one. */
const same = (p) => p.normalize("NFC").toLowerCase();
/** Where a name leads from the folder it's in. Going up past the top stays at the top. */
function reach(from, u) { const out = []; for (const x of `${u.startsWith("/") ? "" : from}${u}`.split("/")) if (x === "..") out.pop(); else if (x && x !== ".") out.push(x); return out.join("/") + (u.endsWith("/") && out.length ? "/" : ""); }
function listedBy(list) {
  const all = (Array.isArray(list) ? list : []).slice(0, 100).map((x) => String(x).replace(/\\/g, "/").replace(/^(\.?\/)+/, "")).filter(Boolean), ok = (x) => /[a-z0-9]/i.test(x) && x.length < 300 && (x.match(/\*+/g) ?? []).length < 4;
  const res = all.filter(ok).map((x) => new RegExp(`^${same(x.endsWith("/") ? `${x}**` : x).replace(/[.+^${}()|[\]\\?]/g, "\\$&").replace(/\*\*\/|\*+/g, (s) => (s === "**/" ? "(.*/)?" : s.length > 1 ? ".*" : "[^/]*"))}$`));
  return { by: (p) => res.some((re) => re.test(same(p))), wide: all.filter((x) => !ok(x)).map((x) => x.slice(0, 40)) };
}
/**
 * Follows the page people open to everything it names, and what those name in turn. A name can also be put together, out of a folder or
 * the start of a name and an ending.
 * Notes, lists, tables and databases may be the app's or somebody's own, so ones it doesn't lead to stay behind, unless swif.json lists
 * them under "files". Pictures, sounds, pages and code go along either way, since following can miss some.
 * `left` is what stays behind, `only` goes along just because swif.json says so, `loose` is the rest it couldn't be followed to, and
 * `wide` is what swif.json lists that says nothing.
 */
export function sift(names, read, listed, root = "", first = ["index.html"]) {
  const licence = (p) => terms.test(p) && prose.test(p) && legal.test(read(p)), odd = new Set(names.filter((p) => !web.test(p.replace(/\.(br|gz|unityweb)$/i, "")) && !ours.test(p) && !known.test(p) && !licence(p))), { by, wide } = listedBy(listed);
  const at = new Map(), called = new Map(), got = new Set(), queue = [], starts = new Set(), ends = new Set();
  for (const p of names) { const s = same(p), n = last(s); at.set(s, [...(at.get(s) ?? []), p]); called.set(n, [...(called.get(n) ?? []), s]); }
  const take = (s) => { for (const p of at.get(s) ?? []) if (!got.has(p)) { got.add(p); if (reads.test(p) || (odd.has(p) && !binary.test(p)) || (!web.test(p) && !binary.test(p))) queue.push(p); } };
  /** Where it would really be found counts first. Only when nothing's there does the same name in another folder. */
  const find = (from, raw, exact) => {
    const u = same(plain(raw.replace(/[?#].*$/, "").trim())); if (!u || u.length > 300 || /^[a-z][a-z0-9+.-]*:|^\/\//.test(u)) return;
    const n = last(u); if (!exact && !called.has(n)) return;
    const spots = [...new Set([reach(dir(same(from)), u), reach("", u)])], hits = spots.flatMap((s) => (exact ? [s, `${s}.js`, `${s.replace(/\/$/, "")}/index.html`] : [s])).filter((s) => at.has(s));
    if (hits.length || exact) return hits.forEach(take);
    const end = `/${reach("", u)}`; for (const s of called.get(n)) if (s.endsWith(end)) take(s);
  };
  const hear = (p) => {
    const t = read(p).replace(/\\\//g, "/");
    // Every stretch between two quotes, whichever way they pair up.
    for (const m of t.matchAll(/["'`]([^"'`\n\\<>]{1,300})(?=["'`])/g)) {
      const x = m[1].slice(m[1].lastIndexOf("}") + 1);
      if (x.includes(".")) { find(p, x); if (/\s/.test(x)) for (const y of x.split(/[\s,]+/)) if (y.includes(".")) find(p, y); }
      if (/^[\w@./ -]+$/.test(m[1]) && (m[1].includes("/") || t[m.index - 1] === "(")) find(p, m[1], true);
    }
    for (const m of t.matchAll(/(?:\b(?:src|href)\s{0,9}=\s{0,9}|url\(\s{0,9})([^\s"'>)]{1,300})/gi)) find(p, m[1]);
    if (lines.test(p)) for (const l of t.split(/\r?\n/).slice(0, 50000)) if (l.includes(".") && l.length < 300) { find(p, l); find(p, l.split(/[\s,]+/).pop()); }
    for (const m of t.matchAll(/["'`}]([\w./@ -]{0,150})(?=(\$\{|["'`]\s*(?:\+|\.concat\()|["'`]))/g)) {
      const s = same(m[1]);
      if (/[a-z]/.test(s) && (s.endsWith("/") || (m[2].length > 1 && /[a-z][\w-]{2,}\.?$|\w\/[\w-]+\.?$/.test(s)))) starts.add(`${reach("", s)}\n${dir(same(p))}`);
    }
    for (const m of t.matchAll(/\.([a-z0-9]{1,10})(?=["'`?#])/gi)) ends.add(m[1].toLowerCase());
    // Names like id + ".webp" say nothing before the ending, but the ids are often listed in the same file. Only pictures, sounds and code count: a page
    // that saves name + ".csv" says nothing about whose list it sits beside.
    const bare = new Set([...t.matchAll(/(?:[(,=?:]\s{0,9}[\w$.[\]]{1,80}\s{0,9}\+\s{0,9}["'`]|`\$\{[^{}`]{1,80}\})\.([a-z0-9]{1,10})["'`]/gi)].map((m) => m[1].toLowerCase()));
    if (bare.size) for (const m of t.matchAll(/["'`]([\w-]{1,80})(?=["'`])/g)) for (const e of bare) for (const s of new Set([dir(same(p)), ""])) { const x = `${s}${same(m[1])}.${e}`; if (at.get(x)?.some((q) => !odd.has(q))) take(x); }
  };
  for (const p of first) take(same(p));
  while (queue.length) {
    while (queue.length) hear(queue.pop());
    // Ones that were followed already count too, or the same names in a backup would look like the only ones there are.
    const fits = names.map(same).filter((s) => { const n = last(s), k = n.lastIndexOf("."); return k >= 0 && ends.has(n.slice(k + 1)); });
    if (names.some((p) => !got.has(p))) for (const pair of starts) { const [s, from] = pair.split("\n"), near = fits.filter((x) => x.startsWith(s) || (from && x.startsWith(from + s))); for (const x of near.length ? near : fits.filter((x) => x.includes(`/${s}`))) take(x); }
  }
  // An export's files are often called the same as its page or its script, with only the ending changed.
  const stem = (p) => dir(p) + last(p).split(".")[0], stems = new Set([...got].map(stem));
  const rest = names.filter((p) => !got.has(p)), only = rest.filter((p) => odd.has(p) && (by(p) || (root && by(`${root}/${p}`)))), left = rest.filter((p) => odd.has(p) && !only.includes(p));
  return { left, only, loose: rest.filter((p) => !odd.has(p) && !ours.test(p) && !known.test(p) && !licence(p) && (/\.x?html?$/i.test(p) || !stems.has(stem(p)))), wide };
}
/**
 * What swif.json says to leave out, under "leave". Private things are why it's there, so it's generous: a bare name counts in any folder, a
 * folder is everything in it, and photos/me.jpg is also the copy a build makes of public/photos/me.jpg.
 * `miss` is what it says that nothing here is called.
 */
export function leaving(names, list, root = "") {
  const top = (p) => p.replace(/^(\.?\/)+/, "").replace(/^(dist|build|out|public|static)\//i, ""), out = new Set(), miss = [];
  for (const x of (Array.isArray(list) ? list : list ? [list] : []).slice(0, 100).map((x) => String(x).trim().replace(/\\/g, "/").replace(/^(\.?\/)+/, "")).filter(Boolean)) {
    const tries = [x, top(x), ...(x.replace(/\/$/, "").includes("/") ? [] : [`**/${x}`])], { by } = listedBy([...tries, ...tries.filter((t) => t && !/[/*]$/.test(t)).map((t) => `${t}/`)]);
    const hits = names.filter((p) => !ours.test(p) && (by(p) || by(top(p)) || (root && by(`${root}/${p}`))));
    for (const p of hits) out.add(p); if (!hits.length && !never.test(x)) miss.push(x.slice(0, 80));
  }
  return { out: [...out], miss };
}
const database = /\.(db3?|sqlite\d?|s3db)([-.](wal|shm|journal))?$/i, facing = /(^|\/)(public|static|dist|build|out|www)\//i;
/**
 * A server part's code goes as it is, but not the databases beside it: those hold what somebody typed in while trying it out, and on swif it
 * starts one of its own. One that swif.json lists under "files" goes, and so does one that sits with the page and is named in the code.
 */
export function stores(names, read, listed, root = "") {
  const { by } = listedBy(listed), named = (p) => names.some((q) => reads.test(q) && read(q).includes(last(p)));
  return names.filter((p) => database.test(p) && !by(p) && !(root && by(`${root}/${p}`)) && !(facing.test(p) && named(p)));
}
/** What's left of some text without its comments, or anything else with a start and an end. One that never ends isn't one. */
export function without(t, a, b) { let out = "", at = 0; for (;;) { const from = t.indexOf(a, at), to = from < 0 ? -1 : t.indexOf(b, from + a.length); if (to < 0) return out + t.slice(at); out += t.slice(at, from); at = to + b.length; } }
/** A few of them by name, and how many more. */
export const some = (l, n = 3) => { const a = l.slice(0, l.length > n + 1 ? n : l.length), more = l.length - a.length; if (more) return `${a.join(", ")} and ${more} more`; return a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0] ?? ""; };
