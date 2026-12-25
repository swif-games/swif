// What swif tells the box, and what the box tells swif.
export type Spec = {
  /** Which app, and which copy of its data: its own, or one that's thrown away after a try. */ app: string; keep: string;
  /** Whose it is, as a name that means nothing here. Only for sharing the places and the disk fairly. */ by?: string;
  /** Which files, and what to start. */ set: string; lang: "node" | "python"; start: string;
  /** How much it may save, if that's less than usual. */ room?: number;
  /** Everywhere it may connect to. */ hosts: string[]; env: Record<string, string>;
};
/** One server part that's running. */
export type Running = { /** Where the box can reach it. */ host: string; port: number; /** What it's called on the way out, so the door knows whose hosts to check. */ from: string; stop: () => Promise<void>; /** Settles when it ends by itself. */ ended: Promise<number | null> };
export type Driver = {
  /** What runs them: gVisor in real life. */ name: string; seal: string;
  /** Gets what the code needs from npm or PyPI, into its own folder. Throws with something to read. */
  build: (dir: string, lang: Spec["lang"], log: (t: string) => void) => Promise<void>;
  /** Runs the project's own build, in place. */
  make: (dir: string, log: (t: string) => void) => Promise<void>;
  run: (s: Spec, dir: string, data: string, log: (t: string) => void) => Promise<Running>;
  /** The address of the door, from inside. */ door: string;
  /** How much is in each folder. One that can't be measured is left out, so an app that makes a mess of its own never gets in the way of the others. */ sizes: (dirs: string[]) => Promise<Record<string, number>>;
  /** Makes a folder the app's own. Only while nothing in it is running: the app could be moving things around in there. */ own: (dir: string) => Promise<void>;
  /** The most a folder may hold, kept by the system itself. With `more`, never more than that on top of what's in it now. */ hold: (dir: string, most: number, more?: number) => Promise<void>;
  /** Is the wall around the boxes still the way it was put up? */ stands: () => Promise<boolean>;
  /** Copies a folder whole, keeping whose it is. */ copy: (from: string, to: string) => Promise<void>;
  /** Stops anything left from last time, and puts up the wall. */ clean: () => Promise<void>;
};
