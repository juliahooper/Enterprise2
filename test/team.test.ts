import { describe, expect, it } from "vitest";
import { TEAM, getMember, resolveAuthor } from "../lib/team";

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

  it("looks members up by id", () => {
    expect(getMember("julia-hooper")?.name).toBe("Julia Hooper");
  });
});
