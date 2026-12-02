import { describe, expect, it } from "vitest";
import {
  getNavTree,
  getPathHome,
  getPathSlugs,
  getReadingOrder,
  getTopic,
  getTopicSlugs,
} from "../lib/content.js";

describe("content loader", () => {
  it("finds all four paths", () => {
    expect(getPathSlugs()).toEqual(["founder", "mnc", "not-for-profit", "startup"]);
  });

  it("finds at least four topics per path", () => {
    for (const pathSlug of getPathSlugs()) {
      expect(getTopicSlugs(pathSlug).length).toBeGreaterThanOrEqual(4);
    }
  });

  it("picks up a section that isn't named content.md", async () => {
    expect(getTopicSlugs("startup")).toContain("commercialisation");
    const topic = await getTopic("startup", "commercialisation");
    expect(topic.file).toBe("content/startup/commercialisation/commercialisation-founding-engineers.md");
  });

  it("orders written topics by topic_order and puts unstarted templates last", () => {
    const [first] = getNavTree().filter((p) => p.slug === "founder");
    const titles = first?.topics ?? [];
    expect(titles[0]?.slug).toBe("contract-negotiations");
    expect(titles.at(-1)?.isPlaceholder).toBe(true);
  });

  it("loads a path home page with frontmatter and rendered html", async () => {
    const home = await getPathHome("founder");
    expect(home.frontmatter.path).toBe("founder");
    expect(home.contentHtml).toContain("<h2");
    expect(home.author?.id).toBe("ciaran-lynch");
  });

  it("falls back to the path label for an unwritten home page", async () => {
    const home = await getPathHome("mnc");
    expect(home.isPlaceholder).toBe(true);
    expect(home.title).toBe("Joining an MNC");
    expect(home.isEmpty).toBe(true);
  });

  it("loads a topic with frontmatter, html and a file reference", async () => {
    const topic = await getTopic("founder", "finance-valuation");
    expect(topic.frontmatter.path).toBe("founder");
    expect(topic.contentHtml).toContain('class="katex"');
    expect(topic.file).toBe("content/founder/finance-valuation/content.md");
  });

  it("throws for a folder with no section", async () => {
    await expect(getTopic("founder", "does-not-exist")).rejects.toThrow();
  });

  it("lists every page in reading order", () => {
    const order = getReadingOrder();
    expect(order[0]).toEqual({ href: "/founder", title: "Becoming a Founder" });
    const topicCount = getPathSlugs().reduce((n, p) => n + getTopicSlugs(p).length, 0);
    expect(order).toHaveLength(getPathSlugs().length + topicCount);
  });
});
