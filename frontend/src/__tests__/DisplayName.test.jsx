import { describe, expect, it } from "vitest";
import { displayName } from "../utils/merchant";

describe("readable merchant names", () => {
  it("strips bank noise from card lines", () => {
    expect(displayName("Recurring Payment authorized on 11/01 Marshall Area Ymca Marshallareay MN S346305782840448 Card 6067")).toBe("Marshall Area Ymca");
    expect(displayName("Recurring Payment authorized on 10/30 Apple.Com/Bill [REDACTED] CA S356303630974617 Card 6067")).toBe("Apple.Com/Bill");
    expect(displayName("Purchase authorized on 11/02 Chipotle 2231 Marshall MN S123456789012 Card 6067")).toBe("Chipotle 2231");
  });

  it("leaves simple names alone", () => {
    expect(displayName("NETFLIX.COM")).toBe("NETFLIX.COM");
    expect(displayName("RENT PAYMENT APARTMENT LLC")).toBe("RENT PAYMENT APARTMENT LLC");
    expect(displayName("")).toBe("");
  });
});
