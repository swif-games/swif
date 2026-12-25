/** Where an app's code comes from on GitHub. Pushing to `main` updates it, unless that's been stopped. */
export type Git = {
  repo: string; /** GitHub's own number for it, which stays the same when it's renamed. */ id?: number; public?: boolean; main: string; /** What it was last brought up to. */ sha?: string;
  /** Stopped by its maker. */ off?: boolean; /** Copied one time, and never followed. */ once?: boolean; /** Why the last push didn't make it. */ bad?: string;
};
/** One you can choose. */
export type Project = { id: number; name: string; repo: string; public: boolean; at: number };
