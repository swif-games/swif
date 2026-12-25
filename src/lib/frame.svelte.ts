// A picture being moved about behind a frame: how far in, which part is in the middle, and what comes out of it.

/** Its shape, the fewest pixels that still look sharp, the most that are any use, and how big the frame is on screen. */
export type Shape = { ratio: number; least: number; most: number; box: number };
export type Opened = { src: string; w: number; h: number; img: HTMLImageElement; file?: File };

/** Reads one somebody chose, or one already up. What it throws is ready to show. */
export async function openPicture(from: File | string): Promise<Opened> {
  if (from instanceof File && from.size > 40e6) throw new Error("That picture is too big. Use one under 40 MB.");
  const file = from instanceof File ? from : undefined, src = from instanceof File ? URL.createObjectURL(from) : from, img = new Image(); img.src = src;
  if ((await img.decode().then(() => true, () => false)) && img.naturalWidth) return { src, w: img.naturalWidth, h: img.naturalHeight, img, file };
  if (file) URL.revokeObjectURL(src);
  throw new Error("swif can't open that. Use a PNG, JPEG, WebP or GIF.");
}

export class Frame {
  readonly src: string; readonly w: number; readonly h: number; readonly file?: File;
  readonly #img: HTMLImageElement; readonly #of: Shape;
  /** The furthest in it goes before it blurs. */
  readonly most: number;
  zoom = $state(1);
  /** Which part of the picture is in the middle, 0 to 1 each way. */
  x = $state(0.5); y = $state(0.5);
  /** How wide the frame is on screen. */
  box = $state(0);
  /** The part of the picture inside the frame, in its own pixels. */
  readonly crop = $derived.by(() => {
    const w = Math.min(this.w, this.h * this.#of.ratio) / this.zoom, h = w / this.#of.ratio;
    return { x: Math.min(Math.max(this.x * this.w - w / 2, 0), this.w - w), y: Math.min(Math.max(this.y * this.h - h / 2, 0), this.h - h), w, h };
  });
  readonly scale = $derived(this.box / this.crop.w);

  constructor(o: Opened, of: Shape) {
    this.src = o.src; this.w = o.w; this.h = o.h; this.file = o.file; this.#img = o.img; this.#of = of; this.box = of.box;
    this.most = Math.min(Math.max(Math.min(o.w, o.h * of.ratio) / of.least, 1), 6);
  }
  /** Nothing cut off: it's the frame's shape already, and nobody has zoomed in. */
  get whole() { return this.zoom === 1 && Math.abs(this.w / this.h / this.#of.ratio - 1) < 0.01; }
  /** Keeps the middle where the frame really is, so it never has to be dragged back from past the edge. */
  move(dx: number, dy: number) { const c = this.crop; this.x = Math.min(Math.max(c.x + c.w / 2 + dx, c.w / 2), this.w - c.w / 2) / this.w; this.y = Math.min(Math.max(c.y + c.h / 2 + dy, c.h / 2), this.h - c.h / 2) / this.h; }
  zoomTo(to: number) { this.move(0, 0); this.zoom = Math.min(Math.max(to, 1), this.most); }
  /** What's in the frame, drawn afresh. Never bigger than it was, and nothing hidden in the file comes along. */
  async cut(...types: string[]): Promise<Blob | null> {
    const c = this.crop, w = Math.round(Math.min(c.w, this.#of.most)), h = Math.round(w / this.#of.ratio), d = Object.assign(document.createElement("canvas"), { width: w, height: h }), g = d.getContext("2d")!;
    g.imageSmoothingQuality = "high"; g.drawImage(this.#img, c.x, c.y, c.w, c.h, 0, 0, w, h);
    let out: Blob | null = null;
    for (const type of types) { out = await new Promise<Blob | null>((r) => d.toBlob(r, type, 0.92)); if (out && out.size <= 7.5e6) break; }
    return out;
  }
  close() { if (this.file) URL.revokeObjectURL(this.src); }
}

/** Drag, wheel, arrow keys, plus and minus, on whatever holds the picture. */
export function moves(node: HTMLElement, frame: Frame) {
  let held: { x: number; y: number } | null = null;
  const on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => node.addEventListener(type, f, { passive: false });
  on("pointerdown", (e) => { if (!e.isPrimary) return; held = { x: e.clientX, y: e.clientY }; node.setPointerCapture(e.pointerId); });
  on("pointermove", (e) => { if (!held || !e.isPrimary) return; frame.move((held.x - e.clientX) / frame.scale, (held.y - e.clientY) / frame.scale); held = { x: e.clientX, y: e.clientY }; });
  on("pointerup", () => { held = null; }); on("pointercancel", () => { held = null; });
  on("wheel", (e) => { e.preventDefault(); frame.zoomTo(frame.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)); });
  on("keydown", (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { e.preventDefault(); frame.move((step[0] * frame.crop.w) / 30, (step[1] * frame.crop.h) / 30); }
    else if (e.key === "+" || e.key === "=") frame.zoomTo(frame.zoom * 1.1); else if (e.key === "-") frame.zoomTo(frame.zoom / 1.1);
  });
  return { update: (to: Frame) => { frame = to; held = null; } };
}
