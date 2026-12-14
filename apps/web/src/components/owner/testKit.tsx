/** Rendering helpers shared by the owner component tests. */
import { fireEvent, render, screen } from "@testing-library/react";

import { authValue, testUser, WithAuth } from "@/test/auth";

export function renderOwner(ui: React.ReactElement) {
  return render(
    <WithAuth value={authValue({ status: "authenticated", user: testUser({ role: "RESTAURANT_OWNER" }) })}>
      {ui}
    </WithAuth>,
  );
}

export const type = (element: Element, value: string) => fireEvent.change(element, { target: { value } });
export const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
export const submitFormOf = (element: Element) => fireEvent.submit(element.closest("form")!);
