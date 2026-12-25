// Sends email, through Cloudflare. Only for getting back in: swif has nothing else to write to anybody about.
import { site } from "./config.ts";
import { one, setSetting, setting, token } from "./db.ts";
import { hide, show } from "./lock.ts";
import * as w from "./world.ts";
type Post = { account: string; key: string; from: string };
const conf = (): Post | undefined => { const s = setting("post"); return s ? JSON.parse(show(s, "post")) : undefined; };
export const on = () => !!setting("post");
export const setUp = (p: Post | null) => setSetting("post", p ? hide(JSON.stringify(p), "post") : "");
export async function send(to: string, subject: string, text: string, html: string): Promise<void> {
  const p = conf(); if (!p) throw new Error("There's no email here");
  const r = await fetch(`${process.env.SWIF_POST ?? "https://api.cloudflare.com/client/v4"}/accounts/${p.account}/email/sending/send`, { method: "POST", headers: { authorization: `Bearer ${p.key}`, "content-type": "application/json" }, body: JSON.stringify({ to, from: { address: p.from, name: "swif" }, subject, text, html }), signal: AbortSignal.timeout(20_000) });
  const x = (await r.json().catch(() => ({}))) as { success?: boolean; errors?: { code?: number; message?: string }[]; result?: { permanent_bounces?: string[]; suppressed_recipients?: string[] } };
  // The address itself stays out of the log.
  if (!r.ok || !x.success) throw new Error(`Cloudflare said ${r.status} ${x.errors?.map((e) => e.code).join(", ") ?? ""}`);
  if (x.result?.permanent_bounces?.length || x.result?.suppressed_recipients?.length) throw new Error("It can't be delivered there");
}
const letter = (head: string, body: string, button: string, link: string, foot: string) => `<!doctype html><html><body style="margin:0;padding:32px 16px;background:#0b111b"><table role="presentation" align="center" width="100%" style="max-width:480px;margin:0 auto;font-family:system-ui,-apple-system,Segoe UI,Arial,sans-serif;color:#f0ecdc"><tr><td style="padding:32px;border-radius:18px;background:#121a27"><h1 style="margin:0 0 14px;font-size:24px;font-weight:600;color:#f6f1d9">${head}</h1><p style="margin:0 0 24px;font-size:16px;line-height:1.5">${body}</p><a href="${link}" style="display:inline-block;padding:13px 26px;border-radius:30px;background:#f6f1d9;color:#06223f;font-size:16px;font-weight:600;text-decoration:none">${button}</a><p style="margin:26px 0 0;font-size:14px;line-height:1.5;color:#a9b0bb">${foot}</p></td></tr></table></body></html>`;
/** Sends a link for choosing a new password. Whoever asked hears the same thing whether or not there's anybody with that email. Nothing changes until the link is used. */
export function forgot(email: string): void {
  const u = one<{ id: string; email: string }>("select id, email from users where email = ?", email); if (!u || !on()) return;
  const s = token(32); w.pass({ signin: u.id, reset: true }, 36e5, s); const link = `${site.origin}/signin/${s}`;
  const foot = "The link works once, for an hour. If you didn't ask for this, you can ignore it. Your password stays the same.";
  void send(u.email, "Choose a new swif password", `Somebody asked for a new password for your swif account. Choose one here:\n\n${link}\n\n${foot}`, letter("Choose a new password", "Somebody asked for a new password for your swif account.", "Choose a password", link, foot)).catch((e) => console.error(new Date().toISOString(), "EMAIL FAILED", (e as Error).message));
}
