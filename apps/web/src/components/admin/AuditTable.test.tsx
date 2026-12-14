import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { AuditEvent } from "@/lib/api/admin";
import { en } from "@/lib/i18n/messages/en";
import { km } from "@/lib/i18n/messages/km";

import { AuditTable } from "./AuditTable";
import { renderAdmin } from "./testKit";

/** Every action the API can record (`AuditAction`). */
const ACTIONS = Object.keys(en.admin.audit.actions) as (keyof typeof en.admin.audit.actions)[];

const event = (action: string, details: Record<string, unknown> = {}): AuditEvent => ({
  id: action,
  occurredAt: "2027-01-16T03:00:00Z",
  actorUserId: "a1",
  actorRole: "ADMIN",
  actorName: "Sok Dara",
  action,
  targetType: "RESTAURANT",
  targetId: "r1",
  targetName: null,
  restaurantId: "r1",
  restaurantName: "Malis",
  details,
});

describe("AuditTable (TC-169)", () => {
  it.each([
    ["en", en],
    ["km", km],
  ] as const)("names every action in %s", (locale, messages) => {
    renderAdmin(<AuditTable events={ACTIONS.map((a) => event(a))} />, locale);

    const words = ACTIONS.map((a) => messages.admin.audit.actions[a]);
    expect(new Set(words).size).toBe(ACTIONS.length);
    for (const text of words) expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("shows who, when and details as text", () => {
    renderAdmin(
      <AuditTable
        events={[event("RESTAURANT_SUSPENDED", { from: "APPROVED", to: "SUSPENDED", reason: "<b>Hygiene</b>" })]}
      />,
    );

    expect(screen.getByText("Sok Dara (Administrator)")).toBeInTheDocument();
    expect(screen.getByText("Saturday, 16 January 2027, 10:00")).toBeInTheDocument();
    expect(screen.getByText("<b>Hygiene</b>")).toBeInTheDocument();
    expect(screen.getByText("Published")).toBeInTheDocument();
  });
});
