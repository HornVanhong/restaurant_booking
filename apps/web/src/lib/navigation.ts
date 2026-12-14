/**
 * Full document loads, used for every change of language. A client-side navigation between `/en` and `/km` would keep
 * the whole other-language page mounted but hidden (cacheComponents), with a second `<main>` and duplicate ids.
 */
export function loadPage(path: string): void {
  window.location.assign(path);
}

/** Like {@link loadPage}, without a new history entry. */
export function replacePage(path: string): void {
  window.location.replace(path);
}
