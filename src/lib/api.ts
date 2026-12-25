// Talking to the server. Anything it says no to comes back as words you can show.
export class No extends Error { status: number; constructor(m: string, status: number) { super(m); this.status = status; } }
async function read<T>(go: Promise<Response>): Promise<T> {
  const r = await go.catch(() => { throw new No("Can't reach swif. Check your internet.", 0); });
  const x = await r.json().catch(() => ({}));
  if (!r.ok) throw new No(x.error ?? "Something went wrong on our side. Try again.", r.status);
  // It was slow, so it had started answering before it knew.
  if (x.sorry) throw new No(x.sorry, 400);
  return x as T;
}
export const get = <T>(path: string) => read<T>(fetch(`/api/${path}`));
export const post = <T = { ok: true; say?: string }>(path: string, body: unknown = {}) => read<T>(fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }));
export const send = <T>(path: string, body: Blob) => read<T>(fetch(`/api/${path}`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body }));
