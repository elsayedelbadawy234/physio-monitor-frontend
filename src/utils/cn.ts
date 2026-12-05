/**
 * Tiny class-name joiner. Keeps component signatures readable without
 * pulling in an extra dependency.
 */
export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}
