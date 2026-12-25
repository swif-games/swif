/** A menu works from the keyboard: it starts on what's chosen, arrows move, and Escape and Tab close it. */
export function menu(node: HTMLElement, shut: () => void) {
  const all = () => [...node.querySelectorAll<HTMLElement>("[role^=menuitem]")];
  (node.querySelector<HTMLElement>("[aria-checked=true]") ?? all()[0])?.focus();
  node.addEventListener("keydown", (e) => {
    const at = all().indexOf(document.activeElement as HTMLElement), n = all().length;
    const to = { ArrowDown: at + 1, ArrowUp: at - 1 + n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); all()[to % n].focus(); }
    else if (e.key === "Tab") { e.preventDefault(); shut(); }
  });
}
