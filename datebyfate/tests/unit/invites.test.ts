import { describe, expect, it } from "vitest";
import type { Person } from "@/lib/people";
import { astrologerLink } from "@/lib/links";
import { newToken, sha256 } from "@/lib/server/crypto";
import { INVITE_DAYS, chartsOf, firstName, inviteExpiry, inviteId, inviteState, sharedPair, tokenShape } from "@/lib/server/invites";

const DAY = 86_400_000;
const now = new Date("2026-11-29T12:00:00Z");

describe("invite tokens", () => {
  it("stores only the hash of a token", () => {
    const { raw, hash } = newToken();
    expect(tokenShape(raw)).toBe(true);
    expect(hash).toBe(sha256(raw));
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(raw);
    expect(inviteId(raw)).toBe(hash);
    expect(newToken().raw).not.toBe(raw);
  });

  it("does not look up anything that cannot be a token", () => {
    for (const bad of ["", "abc", "a".repeat(42), "a".repeat(44), "a".repeat(42) + "/", "a".repeat(42) + "%", undefined, null, 7, ["a".repeat(43)]]) {
      expect(tokenShape(bad)).toBe(false);
      expect(inviteId(bad)).toBeNull();
    }
  });

  it("expires after thirty days, to the millisecond", () => {
    expect(INVITE_DAYS).toBe(30);
    const expiresAt = inviteExpiry(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(30 * DAY);
    expect(inviteState({ expiresAt, revokedAt: null }, now)).toBe("active");
    expect(inviteState({ expiresAt, revokedAt: null }, new Date(expiresAt.getTime() - 1))).toBe("active");
    expect(inviteState({ expiresAt, revokedAt: null }, expiresAt)).toBe("expired");
    expect(inviteState({ expiresAt, revokedAt: null }, new Date(expiresAt.getTime() + DAY))).toBe("expired");
  });

  it("stays revoked, whatever the expiry", () => {
    const revokedAt = new Date(now.getTime() - 1000);
    expect(inviteState({ expiresAt: inviteExpiry(now), revokedAt }, now)).toBe("revoked");
    expect(inviteState({ expiresAt: new Date(now.getTime() - DAY), revokedAt }, now)).toBe("revoked");
  });
});

describe("what an invited person can see", () => {
  const london = { place: "London", lat: 51.5074, lon: -0.1278, tz: "Europe/London" };
  // Records as they come out of the database, with everything a member can have saved.
  const self = { id: "p_self", kind: "self", name: "Alexandra Morgan-Secret", birth: { date: "1990-06-15", time: "14:30", ...london }, home: { place: "Hometown Hideaway", lat: 48.85, lon: 2.35, tz: "Europe/Paris" } } as Person;
  const person = {
    id: "p_them", kind: "match", name: "Nickname Nobody Should See", birth: { date: "1988-02-03", time: null, place: "Leeds", lat: 53.8, lon: -1.55, tz: "Europe/London", extra: "smuggled" },
    status: "current", metDate: "2021-05-06", startDate: "2021-07-08", endDate: null, ending: "them", married: true, children: false, livedTogether: true, stayedFriends: null,
    met: { place: "Meeting Place Cafe", lat: 40.4, lon: -3.7, tz: "Europe/Madrid" },
  } as unknown as Person;
  const invite = { id: "hash", userId: "u_secret", personId: "p_them", expiresAt: inviteExpiry(now), answeredAt: null, revokedAt: null, createdAt: now };
  const pair = sharedPair("Alexandra Morgan-Secret", self, person, invite);

  it("is the pair and nothing else", () => {
    expect(pair).toEqual({
      inviter: "Alexandra",
      member: { birth: { date: "1990-06-15", time: "14:30", ...london } },
      invited: { birth: { date: "1988-02-03", time: null, place: "Leeds", lat: 53.8, lon: -1.55, tz: "Europe/London" } },
      metLat: 40.4,
      answered: false,
      expiresAt: invite.expiresAt.toISOString(),
    });
  });

  it("carries no surname, nickname, relationship record, home, ids or stray fields", () => {
    const json = JSON.stringify(pair);
    for (const secret of ["Morgan", "Nickname", "Hideaway", "Paris", "Cafe", "Madrid", "2021", "married", "ending", "status", "u_secret", "p_them", "p_self", "hash", "smuggled", "@"]) expect(json).not.toContain(secret);
  });

  it("uses the first name only", () => {
    expect(firstName("  Sam  Lee ")).toBe("Sam");
    expect(firstName("Sam")).toBe("Sam");
    expect(firstName(" ")).toBe("Someone");
  });

  it("marks an answered link and reads the charts with the invited person as you", () => {
    expect(sharedPair("Alex", self, person, { ...invite, answeredAt: now }).answered).toBe(true);
    const charts = chartsOf(pair);
    // The invited person's birth time is unknown here, so their chart has no houses and the composite has none.
    expect(charts.you.houses).toBeFalsy();
    expect(charts.them.houses).toBeTruthy();
    expect(charts.houses).toBeNull();
    const both = chartsOf({ ...pair, invited: { birth: { ...pair.invited.birth, time: "08:15" } } });
    expect(both.houses?.located).toBe(true);
    expect(chartsOf({ ...pair, metLat: null, invited: { birth: { ...pair.invited.birth, time: "08:15" } } }).houses?.located).toBe(false);
  });
});

describe("the link to AstrologersDirect", () => {
  const set = (v?: string) => (v === undefined ? delete process.env.ASTROLOGERS_DIRECT_URL : (process.env.ASTROLOGERS_DIRECT_URL = v));

  it("is absent until the address is configured", () => {
    set(undefined);
    expect(astrologerLink({ names: ["Alex", "Sam"] })).toBeNull();
    set("  ");
    expect(astrologerLink()).toBeNull();
    set("javascript:alert(1)");
    expect(astrologerLink()).toBeNull();
  });

  it("sends names only where the configured address asks for them", () => {
    set("https://example.test/book");
    expect(astrologerLink({ names: ["Alex", "Sam"] })).toBe("https://example.test/book");
    set("https://example.test/book?for={names}");
    expect(astrologerLink({ names: ["Alex", "Sam & Co"] })).toBe("https://example.test/book?for=Alex%20and%20Sam%20%26%20Co");
    set(undefined);
  });
});
