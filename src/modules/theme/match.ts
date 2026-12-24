/* Which template a page gets. Plain data and functions: the header and footer are chosen in the browser too. */

export type Rule = { exact?: string[]; prefix?: string; /** Higher = more specific. */ weight: number };
export type Matcher = { include: Rule[]; exclude: Rule[] };

const hits = (rule: Rule, path: string) => (rule.prefix !== undefined ? path.startsWith(rule.prefix) : !!rule.exact?.includes(path));

/**
 * Index of the template for a path, or -1 for the built-in one. The most specific condition
 * wins; between equals, the first in the list (the most recently published).
 */
export function pickTemplate(matchers: Matcher[], path: string) {
  let best = -1;
  let weight = -1;
  matchers.forEach((m, i) => {
    if (m.exclude.some((r) => hits(r, path))) return;
    const w = Math.max(-1, ...m.include.filter((r) => hits(r, path)).map((r) => r.weight));
    if (w > weight) [best, weight] = [i, w];
  });
  return best;
}
