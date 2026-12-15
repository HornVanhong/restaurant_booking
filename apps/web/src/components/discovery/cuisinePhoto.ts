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
