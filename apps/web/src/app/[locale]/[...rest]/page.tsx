import { notFound } from "next/navigation";

export const instant = false;

/** Unknown paths under a locale show the localized not-found page. */
export default function UnknownPage() {
  notFound();
}
