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

export function cuisinePhoto(slug: string): string | undefined {
  const match = PHOTOS.find(([pattern]) => pattern.test(slug.toLowerCase()));
  return match && `/images/cuisines/${match[1]}.jpg`;
}
