/** Rendering helper shared by the administrator component tests. */
import { render } from "@testing-library/react";

import type { Locale } from "@/lib/i18n/config";
import { authValue, testUser, WithAuth } from "@/test/auth";

export function renderAdmin(ui: React.ReactElement, locale: Locale = "en") {
  return render(
    <WithAuth locale={locale} value={authValue({ status: "authenticated", user: testUser({ role: "ADMIN" }) })}>
      {ui}
    </WithAuth>,
  );
}
