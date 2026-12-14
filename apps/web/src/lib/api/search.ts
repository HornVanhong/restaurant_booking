/** Turns page search parameters into the API query, forwarding only known, valid filters (SPEC-004 §2.4). */
const RULES: Record<string, (value: string) => boolean> = {
  q: (v) => [...v].length <= 100,
  cuisine: (v) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 100,
  province: (v) => /^KH-([1-9]|1[0-9]|2[0-5])$/.test(v),
  priceLevel: (v) => /^[1-4]$/.test(v),
  partySize: (v) => /^([1-9]|[1-4][0-9]|50)$/.test(v),
  sort: (v) => v === "name" || v === "newest",
  page: (v) => /^\d{1,4}$/.test(v),
};

export type SearchParams = Record<string, string | string[] | undefined>;

export function toApiSearch(params: SearchParams): { query: URLSearchParams; ignored: string[] } {
  const query = new URLSearchParams();
  const ignored: string[] = [];
  for (const [name, raw] of Object.entries(params)) {
    // An empty field of the search form means "no filter", not a mistake.
    if (raw === undefined || raw === "") continue;
    const rule = Object.hasOwn(RULES, name) ? RULES[name] : undefined;
    const value = typeof raw === "string" ? raw.trim() : undefined;
    if (value === "") continue;
    if (rule && value !== undefined && rule(value)) query.set(name, value);
    else ignored.push(name);
  }
  return { query, ignored };
}
