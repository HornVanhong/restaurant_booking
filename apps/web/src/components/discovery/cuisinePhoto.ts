/**
 * Stock photos that illustrate a cuisine on the home page (CHORE-024). They are decoration (empty alt text) and never
 * stand for a restaurant's own pictures. Cuisines are created by administrators with free slugs, so they are matched by
 * keyword; a cuisine with no match gets no photo rather than a repeated one. Sources: public/images/CREDITS.md.
 */
const PHOTOS: [RegExp, string][] = [
  [/khmer|cambod/, "khmer"],
  [/ital|pizza|pasta/, "italian"],
  [/japan|sushi|ramen/, "japanese"],
  [/chin|dim-?sum|canton/, "chinese"],
  [/sea|fish/, "seafood"],
  [/veg/, "vegetarian"],
  [/burger|fast|american/, "fast-food"],
  [/dessert|cake|bak|pastr|sweet/, "dessert"],
  [/caf|coffee/, "cafe"],
];

/** Chip colours per featured cuisine, in the order of PHOTOS. Every pair keeps 4.5:1 (NFR-006). */
const TONES = [
  "bg-orange-100 text-orange-800",
  "bg-emerald-100 text-emerald-800",
  "bg-rose-100 text-rose-800",
  "bg-red-100 text-red-800",
  "bg-sky-100 text-sky-800",
  "bg-lime-100 text-lime-800",
  "bg-amber-100 text-amber-800",
  "bg-pink-100 text-pink-800",
  "bg-yellow-100 text-yellow-800",
];

const rank = (slug: string) => PHOTOS.findIndex(([pattern]) => pattern.test(slug.toLowerCase()));

export function cuisinePhoto(slug: string): string | undefined {
  const index = rank(slug);
  return index < 0 ? undefined : `/images/cuisines/${PHOTOS[index][1]}.jpg`;
}

/** Puts the cuisines that have a photo first, in the order above (Khmer first); the rest keep their order. */
export function byFeatured(a: { slug: string }, b: { slug: string }): number {
  const ra = rank(a.slug);
  const rb = rank(b.slug);
  return (ra < 0 ? PHOTOS.length : ra) - (rb < 0 ? PHOTOS.length : rb);
}

export function cuisineTone(slug: string): string {
  const index = rank(slug);
  return index < 0 ? "bg-stone-100 text-stone-700" : TONES[index];
}
