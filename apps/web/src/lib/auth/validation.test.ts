import { describe, expect, it } from "vitest";

import { emailError, passwordError, phoneError } from "./validation";

describe("client-side validation mirrors the API rules", () => {
  it("checks email shape", () => {
    expect(emailError("")).toBeDefined();
    expect(emailError("a@b")).toBeDefined();
    expect(emailError(" a@b.co ")).toBeUndefined();
  });

  it("limits passwords by characters and UTF-8 bytes", () => {
    expect(passwordError("a".repeat(9))).toBeDefined();
    expect(passwordError("a".repeat(10))).toBeUndefined();
    expect(passwordError("a".repeat(73))).toBeDefined();
    expect(passwordError("ក".repeat(24))).toBeUndefined(); // 72 bytes
    expect(passwordError("ក".repeat(25))).toBeDefined(); // 75 bytes
  });

  it("accepts an empty or well-formed phone", () => {
    expect(phoneError("")).toBeUndefined();
    expect(phoneError("+85512345678")).toBeUndefined();
    expect(phoneError("12ab")).toBeDefined();
  });
});
