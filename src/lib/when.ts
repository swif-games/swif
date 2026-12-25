/** How long ago, short enough to sit beside a name. */
export function when(at: number, now = Date.now()): string {
  const m = (now - at) / 6e4, a = new Date(at), b = new Date(now), days = Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()).getTime() - new Date(a.getFullYear(), a.getMonth(), a.getDate()).getTime()) / 864e5);
  if (m < 2) return "Just now";
  if (m < 60) return `${Math.floor(m)}m ago`;
  if (days < 1 || m < 360) return `${Math.floor(m / 60)}h ago`;
  if (days < 2) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 60) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}
