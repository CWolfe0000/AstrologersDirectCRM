import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { emailTokenId, packEmail, unpackEmail } from "@/lib/email-token";
import { PasswordField } from "@/components/forms";
import { passwordProblem } from "@/lib/password-rules";

describe("changing the email", () => {
  it("round-trips the new address through the link", () => {
    expect(unpackEmail(packEmail("New.Person+x@Example.com"))).toBe("new.person+x@example.com");
  });
  it("rejects a malformed or oversized address in the link", () => {
    for (const bad of ["", "abc", "not base64!", "x".repeat(500), packEmail("nobody"), "%%%%"]) expect(unpackEmail(bad)).toBeNull();
  });
  it("binds the stored token to the address, so an altered link finds nothing", () => {
    const raw = "a".repeat(32);
    expect(emailTokenId(raw, "a@b.co")).toBe(emailTokenId(raw, " A@B.CO "));
    expect(emailTokenId(raw, "a@b.co")).not.toBe(emailTokenId(raw, "c@d.co"));
    expect(emailTokenId(raw, "a@b.co")).not.toBe(emailTokenId("b".repeat(32), "a@b.co"));
  });
});

describe("the password box", () => {
  it("is hidden by default, with a Show button that names what it does", () => {
    const html = renderToStaticMarkup(createElement(PasswordField, { id: "pw", name: "password", autoComplete: "current-password" }));
    expect(html).toContain('type="password"');
    expect(html).toContain(">Show<");
    expect(html).toContain('aria-label="Show Password"');
    expect(html).toContain('aria-pressed="false"');
    expect(html.toLowerCase()).toContain('autocomplete="current-password"');
  });
  it("keeps the password rules", () => {
    expect(passwordProblem("short")).toMatch(/10/);
    expect(passwordProblem("long enough password")).toBeNull();
  });
});
