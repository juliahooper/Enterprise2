import { describe, expect, it } from "vitest";
import { TEAM, canAccept, getMember, resolveAuthor } from "../lib/team";

describe("team roster", () => {
  it("has the 16 Group B members with unique ids", () => {
    expect(TEAM).toHaveLength(16);
    expect(new Set(TEAM.map((m) => m.id)).size).toBe(16);
  });

  it("resolves the author strings writers actually use", () => {
    expect(resolveAuthor("Ciarán Lynch (Path Lead)")?.id).toBe("ciaran-lynch");
    expect(resolveAuthor("Peter")?.id).toBe("peter-kennedy");
    expect(resolveAuthor("Eoin")?.id).toBe("eoin-okelly");
    expect(resolveAuthor("Waleed")?.id).toBe("ahmad-waleed");
    expect(resolveAuthor("Nathan Dobbyn")?.id).toBe("nathan-dobbyn");
  });

  it("returns undefined for template placeholders and unknown names", () => {
    expect(resolveAuthor("Your name")).toBeUndefined();
    expect(resolveAuthor("Your name (Path Lead)")).toBeUndefined();
    expect(resolveAuthor(undefined)).toBeUndefined();
    expect(resolveAuthor("")).toBeUndefined();
  });

  it("lets authors, editors, the product owner and the path lead accept suggestions", () => {
    const section = { path: "founder", authorId: "nathan-dobbyn" };
    expect(canAccept("nathan-dobbyn", section)).toBe(true);
    expect(canAccept("patrick-oshea", section)).toBe(true);
    expect(canAccept("cian-mcnamara", section)).toBe(true);
    expect(canAccept("julia-hooper", section)).toBe(true);
    expect(canAccept("ciaran-lynch", section)).toBe(true);
    expect(canAccept("peter-kennedy", section)).toBe(false);
    expect(canAccept("andy-cao", section)).toBe(false);
    expect(canAccept("nobody", section)).toBe(false);
  });

  it("looks members up by id", () => {
    expect(getMember("julia-hooper")?.name).toBe("Julia Hooper");
  });
});
