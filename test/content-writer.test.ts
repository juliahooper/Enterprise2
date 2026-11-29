import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getSectionIndex,
  getWriterDoc,
  getWriterDocSlugs,
  readContentFile,
  writeContentFile,
} from "../lib/content";

describe("writer docs and the section index", () => {
  it("lists and loads a writer doc beside a section", async () => {
    expect(getWriterDocSlugs("startup", "commercialisation")).toEqual(["slotbook-simulator-design"]);
    const doc = await getWriterDoc("startup", "commercialisation", "slotbook-simulator-design");
    expect(doc.title).toBe("SlotBook Simulator: Game Design");
    expect(doc.file).toBe("content/startup/commercialisation/slotbook-simulator-design.md");
    await expect(getWriterDoc("startup", "commercialisation", "nope")).rejects.toThrow();
  });

  it("indexes every page with its file and owner", () => {
    const index = getSectionIndex();
    expect(index.find((s) => s.page === "/founder/finance-valuation")).toMatchObject({
      file: "content/founder/finance-valuation/content.md",
      path: "founder",
      authorId: "nathan-dobbyn",
    });
    expect(index.find((s) => s.page === "/startup/commercialisation/docs/slotbook-simulator-design")).toMatchObject({
      authorId: "julia-hooper",
    });
    expect(index.find((s) => s.page === "/mnc")?.title).toBe("Joining an MNC");
    expect(index).toHaveLength(4 + 16 + 1);
  });
});

describe("content file access", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reads content markdown only", () => {
    expect(readContentFile("content/founder/home.md")).toContain("Becoming a Founder");
    expect(readContentFile("content/founder/missing.md")).toBeUndefined();
    expect(readContentFile("package.json")).toBeUndefined();
    expect(readContentFile("content/../package.json")).toBeUndefined();
    expect(readContentFile("content/../../secret.md")).toBeUndefined();
  });

  it("refuses to write outside content/", () => {
    expect(() => writeContentFile("lib/team.md", "x")).toThrow();
    expect(() => writeContentFile("content/../README.md", "x")).toThrow();
  });
});
