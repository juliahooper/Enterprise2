import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import YAML from "yaml";
import {
  WORLD_ORDER,
  citeHtml,
  getCheckpoints,
  getWorld,
  getWorldMeta,
  isPlaceholder,
  matchCheckpoints,
  orderPaths,
  parseWorld,
  placeholderPrompt,
  sourceHtml,
} from "../lib/world.js";

const minimal = {
  world: {
    number: 9,
    city: "Testville",
    path_label: "Test",
    tagline: "A test road.",
    accent: "#123456",
    banner: "/pixel/banners/dublin.svg",
  },
};

describe("world.yaml", () => {
  it("validates all four worlds", () => {
    for (const slug of WORLD_ORDER) {
      const w = getWorld(slug);
      expect(w, slug).not.toBeNull();
      expect(w?.checkpoint_icons.length).toBe(4);
      expect(w?.fit_check?.questions.length).toBe(6);
      expect(w?.sources.length).toBeGreaterThan(0);
    }
  });

  it("numbers the worlds 1 to 4 in order", () => {
    expect(WORLD_ORDER.map((s) => getWorld(s)?.world.number)).toEqual([1, 2, 3, 4]);
  });

  it("has a citation target for every [n] it uses", () => {
    for (const slug of WORLD_ORDER) {
      const w = getWorld(slug);
      const text = JSON.stringify([w?.what, w?.fit_check?.basis]);
      for (const m of text.matchAll(/\[(\d+)\]/g)) {
        expect(Number(m[1]), `${slug} cites [${m[1]}]`).toBeLessThanOrEqual(w?.sources.length ?? 0);
      }
    }
  });

  it("fills in defaults for optional fields", () => {
    const w = parseWorld(minimal, "x.yaml");
    expect(w.what).toEqual([]);
    expect(w.checkpoint_icons).toEqual([]);
    expect(w.fit_check).toBeUndefined();
  });

  it("names the file and field when a world is broken", () => {
    const broken = YAML.parse(
      "world:\n  number: one\n  city: X\n  path_label: X\n  tagline: X\n  accent: red\n  banner: x.svg\n",
    );
    expect(() => parseWorld(broken, "content/x/world.yaml")).toThrowError(
      /content\/x\/world\.yaml: world\.number: .*world\.accent: must be a colour/s,
    );
  });

  it("rejects fit-check points outside 0-2", () => {
    const bad = {
      ...minimal,
      fit_check: {
        questions: [{ q: "Q", options: [{ label: "a", points: 5 }, { label: "b", points: 0 }] }],
        results: [{ min: 0, title: "t", text: "t" }],
      },
    };
    expect(() => parseWorld(bad, "w.yaml")).toThrowError(/fit_check\.questions\.0\.options\.0\.points/);
  });

  it("falls back for a path without world.yaml", () => {
    const meta = getWorldMeta("no-such-path", "New path");
    expect(meta.label).toBe("New path");
    expect(meta.accent).toMatch(/^#/);
    expect(getWorld("no-such-path")).toBeNull();
  });

  it("orders known worlds first, then new folders", () => {
    expect(orderPaths(["startup", "zeta", "founder", "alpha", "mnc"])).toEqual([
      "founder",
      "startup",
      "mnc",
      "alpha",
      "zeta",
    ]);
  });
});

describe("text helpers", () => {
  it("turns [n] into a superscript source link and escapes html", () => {
    const html = citeHtml("Risky <b> [1] and [12].");
    expect(html).toContain("&lt;b&gt;");
    expect(html).toContain('<sup class="cite"><a href="#src-1" aria-label="Source 1">[1]</a></sup>');
    expect(html).toContain('href="#src-12"');
  });

  it("keeps [placeholders] visible in muted italics", () => {
    expect(citeHtml("co-founder, [Company]")).toBe('co-founder, <em class="placeholder">[Company]</em>');
  });

  it("detects and unwraps PLACEHOLDER fields", () => {
    expect(isPlaceholder("PLACEHOLDER")).toBe(true);
    expect(isPlaceholder("PLACEHOLDER: ask them")).toBe(true);
    expect(isPlaceholder("Aoife Byrne")).toBe(false);
    expect(isPlaceholder(undefined)).toBe(true);
    expect(placeholderPrompt("PLACEHOLDER: what surprised you?")).toBe("what surprised you?");
  });

  it("links a trailing domain or DOI in a source", () => {
    expect(sourceHtml("Y Combinator deal. ycombinator.com/deal")).toBe(
      'Y Combinator deal. <a href="https://ycombinator.com/deal">ycombinator.com/deal</a>',
    );
    expect(sourceHtml("Zhao (2006). doi:10.1037/0021-9010.91.2.259")).toContain(
      'href="https://doi.org/10.1037/0021-9010.91.2.259"',
    );
    expect(sourceHtml("A book (2012)")).toBe("A book (2012)");
  });
});

describe("checkpoints", () => {
  const t = (slug: string, isPlaceholder = false) => ({ slug, title: slug, isPlaceholder });

  it("matches by topic slug, then fills from reading order", () => {
    const icons = [
      { icon: "a", title: "A", topic: "two" },
      { icon: "b", title: "B" },
    ];
    const { pairs, extra } = matchCheckpoints(icons, [t("one"), t("two"), t("three")], 3);
    expect(pairs.map((p) => p.topic.slug)).toEqual(["two", "one", "three"]);
    expect(pairs[2]?.entry).toBeUndefined();
    expect(extra).toEqual([]);
  });

  it("caps at four and lists the rest as extra", () => {
    const { pairs, extra } = matchCheckpoints(
      [],
      ["a", "b", "c", "d", "e"].map((s) => t(s)),
    );
    expect(pairs.length).toBe(4);
    expect(extra.map((x) => x.slug)).toEqual(["e"]);
  });

  it("builds the founder world in world.yaml order with real titles", () => {
    const { checkpoints } = getCheckpoints("founder");
    expect(checkpoints.map((c) => c.slug)).toEqual([
      "contract-negotiations",
      "commercialisation",
      "finance-valuation",
      "corruption-and-governance",
    ]);
    expect(checkpoints[0]?.icon).toBe("/pixel/icons/san-francisco/contract.svg");
    expect(checkpoints[0]?.hasGame).toBe(true);
    const last = checkpoints[3];
    expect(last?.isPlaceholder).toBe(true);
    expect(last?.icon).toBe("/pixel/icons/san-francisco/tbc.svg");
    expect(last?.title).toBe("Corruption and governance");
  });

  it("keeps unmapped topic folders reachable", () => {
    const { checkpoints, extra } = getCheckpoints("not-for-profit");
    expect(checkpoints.length).toBe(4);
    expect(extra.map((c) => c.slug)).toContain("topic-3");
    expect(getCheckpoints("no-such-path").checkpoints).toEqual([]);
  });
});

describe("topic colours", () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
    return (hi + 0.05) / (lo + 0.05);
  };

  it("samples every topic colour from its city's banner art", () => {
    for (const slug of WORLD_ORDER) {
      const w = getWorld(slug);
      const svg = fs.readFileSync(path.join(process.cwd(), "public", w?.world.banner ?? ""), "utf8").toUpperCase();
      for (const entry of w?.checkpoint_icons ?? []) {
        if (!entry.colour) continue;
        expect(svg, `${slug} ${entry.title}: ${entry.colour} is not in ${w?.world.banner}`).toContain(`FILL="${entry.colour.toUpperCase()}"`);
      }
    }
  });

  it("keeps every topic colour readable: a 3:1 frame on the panel, 4.5:1 for dark badge text", () => {
    for (const slug of WORLD_ORDER) {
      for (const entry of getWorld(slug)?.checkpoint_icons ?? []) {
        if (!entry.colour) continue;
        expect(contrast(entry.colour, "#1A1440"), `${slug} ${entry.title} frame`).toBeGreaterThanOrEqual(3);
        expect(contrast(entry.colour, "#0B0820"), `${slug} ${entry.title} badge`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("passes the colour through to the checkpoint", () => {
    const first = getCheckpoints("founder").checkpoints[0];
    expect(first?.colour).toBe(getWorld("founder")?.checkpoint_icons[0]?.colour);
  });
});
