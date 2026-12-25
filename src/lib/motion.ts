/** How long something moves for: not at all, if you've asked your computer for less motion. */
export const ms = (n: number) => (matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : n);
