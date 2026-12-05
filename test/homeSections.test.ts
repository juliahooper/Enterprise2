import { describe, expect, it } from "vitest";
import { getPathHome } from "../lib/content.js";
import { isBlank, parseAnecdotes, parseQuestions, splitHomeSections, stripTags } from "../lib/homeSections.js";

describe("home.md sections", () => {
  it("splits the founder home page into its three brief sections", async () => {
    const home = await getPathHome("founder");
    const s = splitHomeSections(home.contentHtml);
    expect(s.preReading?.title).toMatch(/pre-reading/i);
    expect(s.anecdotes?.title).toMatch(/anecdotes/i);
    expect(s.reflection?.title).toMatch(/reflection/i);
    expect(s.other).toEqual([]);

    const pre = parseQuestions(s.preReading?.html ?? "");
    expect(pre.items.length).toBe(5);
    expect(stripTags(pre.before)).toMatch(/have a think/i);

    const ghosts = parseAnecdotes(s.anecdotes?.html ?? "");
    expect(ghosts.length).toBe(3);
    expect(ghosts[0]?.title).toBe("The co-founder who got diluted (Facebook, 2005)");
    expect(ghosts[0]?.bodyHtml).toContain("Saverin");

    expect(parseQuestions(s.reflection?.html ?? "").items.length).toBe(6);
  });

  it("leaves template home pages without brief sections", async () => {
    const s = splitHomeSections((await getPathHome("mnc")).contentHtml);
    expect(s.preReading).toBeUndefined();
    expect(s.anecdotes).toBeUndefined();
  });

  it("reads the page's own headings, as the template uses them", () => {
    const s = splitHomeSections(
      '<h2 id="a">Before you read</h2><ol><li>Q</li></ol><h2 id="b">Real-world stories</h2><p>s</p>' +
        '<h2 id="c">Finish line</h2><ol><li>R</li></ol><h2 id="d">Additional resources</h2><p>r</p>',
    );
    expect(s.preReading?.id).toBe("a");
    expect(s.anecdotes?.id).toBe("b");
    expect(s.reflection?.id).toBe("c");
    expect(s.resources?.html).toBe("<p>r</p>");
    expect(s.other).toEqual([]);
  });

  it("keeps extra writer sections and intro text", () => {
    const s = splitHomeSections(
      '<p>Hi</p><h2 id="a">Pre-Reading</h2><p>x</p><h2 id="b">Why we wrote this</h2><p>y</p>',
    );
    expect(s.intro).toBe("<p>Hi</p>");
    expect(s.preReading?.id).toBe("a");
    expect(s.other).toEqual([{ id: "b", title: "Why we wrote this", html: "<p>y</p>" }]);
  });

  it("reads only top-level list items", () => {
    const q = parseQuestions("<p>Lead</p><ol><li>One<ul><li>sub</li></ul></li><li>Two</li></ol><p>After</p>");
    expect(q.items).toEqual(["One<ul><li>sub</li></ul>", "Two"]);
    expect(q.after).toBe("<p>After</p>");
    expect(parseQuestions("<p>No list</p>").items).toEqual([]);
  });

  it("joins follow-on paragraphs into the previous anecdote", () => {
    const a = parseAnecdotes("<p>Intro without bold</p><p><strong>Title.</strong> Body</p><p>More</p>");
    expect(a).toEqual([{ title: "Title", bodyHtml: "<p>Body</p><p>More</p>" }]);
  });

  it("detects blank html", () => {
    expect(isBlank("<p> </p>")).toBe(true);
    expect(isBlank(undefined)).toBe(true);
    expect(isBlank("<p>x</p>")).toBe(false);
  });
});
