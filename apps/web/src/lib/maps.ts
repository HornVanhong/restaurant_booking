/**
 * Google Maps directions to a point (FR-033, SPEC-009). A plain link: nothing is loaded from Google, so the
 * Content-Security-Policy (NFR-011) is unchanged. Format: Google's documented "Maps URLs" (`api=1` is required).
 */
export function directionsUrl(latitude: number, longitude: number): string {
  const query = new URLSearchParams({ api: "1", destination: `${latitude},${longitude}` });
  return `https://www.google.com/maps/dir/?${query}`;
}
