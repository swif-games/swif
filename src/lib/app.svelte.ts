/** Getting from the browser into the app. A page can't ask whether it's installed, so this remembers what happened last time. */
import { scheme } from "./store.svelte";
const KEY = "swif:app";
/** This browser has opened it before. */
export const opened = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
const keep = (yes: boolean) => { try { if (yes) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch { /* Then it asks again next time. */ } };
export const inApp = (page: "join" | "signin", code: string) => `${scheme}://${page}/${code}`;
/** After pressing something that opens it. If this page is still in front a moment later, nothing did. */
export class Opening {
  how = $state<"" | "open" | "nothing">("");
  #wait = 0;
  go = () => { this.clear(); this.#wait = window.setTimeout(() => { const no = document.visibilityState === "visible" && document.hasFocus(); this.how = no ? "nothing" : "open"; keep(!no); }, 2500); };
  clear = () => { this.how = ""; clearTimeout(this.#wait); };
}
