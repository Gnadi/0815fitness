export const STIL_IDS = ['haende', 'echo', 'chrom', 'tor', 'aura'] as const
export type StilId = (typeof STIL_IDS)[number]
/** Jeder Stil hat gleich viele Farben, damit ein Wechsel des Stils die Farbwahl nie ungültig macht. */
export const FARBEN_JE_STIL = 3
