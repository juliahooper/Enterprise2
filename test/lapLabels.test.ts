import { describe, expect, it } from "vitest";
import { lapItems, shortenLabel } from "../lib/lapLabels.js";
import { readMinutes, wordCount } from "../lib/readTime.js";

describe("lap bar labels", () => {
  it("shortens the standard section names", () => {
    expect(shortenLabel("Introduction")).toBe("Intro");
    expect(shortenLabel("Key Concepts")).toBe("Key concepts");
    expect(shortenLabel("Case Study: Microsoft's Tay chatbot")).toBe("Case study");
    expect(shortenLabel("Exercise: The launch deadline")).toBe("Exercise");
    expect(shortenLabel("Try it: Runway & Dilution Simulator")).toBe("Mini-game");
    expect(shortenLabel("Interactive Element: Choose your next step")).toBe("Mini-game");
    expect(shortenLabel("Play it: the SlotBook Simulator")).toBe("Mini-game");
    expect(shortenLabel("Additional Resources")).toBe("Resources");
    expect(shortenLabel("Go deeper")).toBe("Resources");
    expect(shortenLabel("References")).toBe("Sources");
  });

  it("cuts long headings at a word boundary", () => {
    expect(shortenLabel("Your new job: researcher, interviewer")).toBe("Your new job");
    const long = shortenLabel("Declaration of Generative AI and AI-assisted technologies");
    expect(long.length).toBeLessThanOrEqual(16);
    expect(long.endsWith("…")).toBe(true);
    expect(shortenLabel("Supercalifragilisticexpialidocious").length).toBe(16);
  });

  it("builds lap items from h2s only", () => {
    const items = lapItems([
      { depth: 2, id: "introduction", text: "Introduction" },
      { depth: 3, id: "sub", text: "Sub" },
      { depth: 2, id: "exercise", text: "Exercise" },
    ]);
    expect(items).toEqual([
      { id: "introduction", label: "Intro", full: "Introduction" },
      { id: "exercise", label: "Exercise", full: "Exercise" },
    ]);
  });
});

describe("read time", () => {
  it("counts words and rounds minutes, at least 1", () => {
    expect(wordCount("<p>one two <b>three</b></p>")).toBe(3);
    expect(wordCount("")).toBe(0);
    expect(readMinutes("<p>x</p>")).toBe(1);
    expect(readMinutes(`<p>${"word ".repeat(700)}</p>`)).toBe(4);
  });
});
