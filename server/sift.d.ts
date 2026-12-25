export const never: { test(p: string): boolean };
export const secret: (p: string) => boolean;
export function sift(names: string[], read: (p: string) => string, listed?: unknown, root?: string, first?: string[]): { left: string[]; only: string[]; loose: string[]; wide: string[] };
export function leaving(names: string[], list: unknown, root?: string): { out: string[]; miss: string[] };
export function stores(names: string[], read: (p: string) => string, listed?: unknown, root?: string): string[];
export function without(t: string, a: string, b: string): string;
export const some: (l: string[], n?: number) => string;
