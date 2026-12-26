// The Tankster AI logo kit, on the built @tanksterai/css (dist/brand). The kit is generated outside this repository
// by the private logo generator; these checks hold whatever it writes. Every file is listed in index.json with
// its use; nothing runs script or reaches the network; stills never move; every moving file plays once, stops under
// prefers-reduced-motion and falls back to its still; sizes stay small enough for a page or an <img>. The products'
// moving lockups (src/brand/once) ship; their moving symbols and the repeating files (src/brand/loop) stay out of the
// package and keep the same rules.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, test } from "vitest";

import { closestStrikes, gifPlaysOnce, icoPictures, pngSize, reducedMotionFaults, strikes } from "./brand-checks.ts";

const DIST = path.resolve(import.meta.dirname, "../packages/css/dist/brand");

function walk(dir: string, base = dir): string[] {
  return readdirSync(dir)
    .sort()
    .flatMap((name) => {
      const full = path.join(dir, name);
      return statSync(full).isDirectory()
        ? walk(full, base)
        : [path.relative(base, full).split(path.sep).join("/")];
    });
}

const all = walk(DIST);
const svgs = all.filter((f) => f.endsWith(".svg"));
const index: Record<string, string> = JSON.parse(
  readFileSync(path.join(DIST, "index.json"), "utf8"),
);

test("index.json lists every packaged file (SVG, PNG and ICO) with its use, and nothing else", () => {
  const packaged = all.filter((f) => f !== "index.json");
  expect(Object.keys(index).sort()).toEqual(packaged.sort());
  for (const use of Object.values(index)) expect(use.length).toBeGreaterThan(0);
});

// Named, not counted: a product dropped, renamed or swapped for another fails.
const PRODUCTS = [
  "adlc",
  "attache",
  "cerberus-review",
  "currency-harness",
  "dionysus",
  "docket",
  "egress-proxy",
  "grit",
  "horae",
  "keymaster",
  "mcp-trust",
  "night-ledger",
  "portfolio-watch",
  "quarterdeck",
  "skillscan",
  "stratum",
  "tankster-ui",
  "trading-agent-guard",
];

const MASTER = ["mark", "mark-ember", "mark-white", "mark-black", "tile", "avatar-square", "avatar-circle", "lockup", "stacked"];

test("the kit has the company logo's parts and all eighteen public products", () => {
  for (const f of [
    ...MASTER,
    ...["mark", "lockup", "stacked"].map((f) => `light/${f}`),
    ...["tile", "tile-contained", "lockup", "stacked"].map((f) => `once/${f}`),
    ...["lockup", "stacked"].map((f) => `light/once/${f}`),
    ...[16, 24, 32].flatMap((z) => ["", "-ember", "-white", "-black"].map((tone) => `small/small-${z}${tone}`)),
  ])
    expect(svgs).toContain(`svg/master/${f}.svg`);
  const products = new Set(
    svgs
      .filter((f) => f.startsWith("svg/products/"))
      .map((f) => f.split("/")[2]),
  );
  expect([...products].sort()).toEqual(PRODUCTS);
  for (const p of PRODUCTS)
    for (const f of ["symbol", "symbol-16", "symbol-24", "symbol-32", "lockup", "light/lockup"])
      expect(svgs).toContain(`svg/products/${p}/${f}.svg`);
  for (const f of [
    "favicon-16.png",
    "favicon-24.png",
    "favicon-32.png",
    "favicon-48.png",
    "favicon.ico",
    "apple-touch-icon-180.png",
    "icon-192.png",
    "icon-512.png",
    "og-1200x630.png",
  ])
    expect(all).toContain(`png/${f}`);
});

// What is drawn, without the outer tag that sets the size, and with the ids numbered in order: each file has ids of its own.
const drawing = (file: string) => {
  const text = readFileSync(path.join(DIST, file), "utf8");
  const ids = new Map<string, number>();
  return text.slice(text.indexOf(">") + 1).replace(/(\bid="|href="#|url\(#)([^")]+)/g, (_, before: string, id: string) => {
    if (!ids.has(id)) ids.set(id, ids.size);
    return `${before}${ids.get(id)}`;
  });
};

test("no two files share an id, so any of them can be inline on the same page", () => {
  const owner = new Map<string, string>();
  const shared: string[] = [];
  for (const f of svgs)
    for (const [, id] of readFileSync(path.join(DIST, f), "utf8").matchAll(/\bid="([^"]+)"/g)) {
      if (owner.has(id) && owner.get(id) !== f) shared.push(`${id}: ${owner.get(id)}, ${f}`);
      owner.set(id, f);
    }
  expect(shared.slice(0, 5)).toEqual([]);
});

test("no size is redrawn: every small file is the full drawing, scaled", () => {
  for (const z of [16, 24, 32]) {
    for (const tone of ["", "-ember", "-white", "-black"])
      expect(drawing(`svg/master/small/small-${z}${tone}.svg`)).toBe(drawing(`svg/master/mark${tone}.svg`));
    for (const p of PRODUCTS)
      expect(drawing(`svg/products/${p}/symbol-${z}.svg`)).toBe(drawing(`svg/products/${p}/symbol.svg`));
  }
});

// The keyTimes lists with any time written to fewer than three decimals. "0" and "1", the ends, are exact as they are;
// "0.0" is not: it is what a tenth-of-the-loop rounding makes of every early time.
function coarseKeyTimes(svg: string): string[] {
  return Array.from(svg.matchAll(/\skeyTimes="([^"]*)"/g), (m) => m[1]).filter((list) =>
    list.split(";").some((t) => !/^(?:[01]|[01]\.\d{3,})$/.test(t.trim())),
  );
}

test("the timing check catches a rounded list, or one rounded time, beside precise ones", () => {
  const lists = ["0;0.1234;1", "0;0.1;0.2;1", "0;0.0;0.0;1", "0;0.1234;0.2;1", "0.0000;0.0689;1.0000"];
  expect(coarseKeyTimes(lists.map((l) => `<a keyTimes="${l}"/>`).join(""))).toEqual(["0;0.1;0.2;1", "0;0.0;0.0;1", "0;0.1234;0.2;1"]);
});

const SRC = path.resolve(import.meta.dirname, "../packages/css/src/brand");
const kept = (folder: string) => walk(path.join(SRC, folder)).filter((f) => f.endsWith(".svg"));
const [onces, loops] = [kept("once"), kept("loop")];

test("the package's moving files are the company's and the public products' lockups, for dark and light pages", () => {
  const moving = svgs.filter((f) => /<animate/.test(readFileSync(path.join(DIST, f), "utf8")));
  // Named from PRODUCTS, so a product that is not public fails here if its file ever gets in.
  const lockups = PRODUCTS.flatMap((p) => ["lockup", "light/lockup"].map((f) => `once/products/${p}/${f}.svg`));
  expect(moving.sort()).toEqual(
    [
      ...["once/tile", "once/tile-contained", "once/lockup", "once/stacked", "light/once/lockup", "light/once/stacked"].map((f) => `svg/master/${f}.svg`),
      ...lockups,
    ].sort(),
  );
  // Copied as they are.
  for (const f of lockups) expect(readFileSync(path.join(DIST, f), "utf8"), f).toBe(readFileSync(path.join(SRC, f), "utf8"));
  // Every product file in the repository has its repeating twin.
  expect(onces).toEqual(PRODUCTS.flatMap((p) => ["light/lockup", "lockup", "symbol"].map((f) => `products/${p}/${f}.svg`)));
  expect(loops.filter((f) => f.startsWith("products/"))).toEqual(onces);
});

describe("the checks report a fault planted in a real file", () => {
  const read = (f: string) => readFileSync(path.join(SRC, f), "utf8");
  test.each(["svg/master/once/tile.svg", "svg/master/once/lockup.svg", "once/products/grit/symbol.svg", "loop/products/grit/lockup.svg"])("a renamed reduced-motion class in %s", (f) => {
    const svg = read(f);
    expect(reducedMotionFaults(svg)).toEqual([]);
    const parts = svg.split('class="mo"');
    expect(parts.length).toBeGreaterThan(2);
    // Each layer that moves on its own, not only all of them together. An empty layer has nothing to hide.
    const planted = parts.slice(1).map((_, i) => reducedMotionFaults(`${parts.slice(0, i + 1).join('class="mo"')}class="mx"${parts.slice(i + 1).join('class="mo"')}`));
    const empty = parts.slice(1).filter((p) => /^>\s*<\/g>/.test(p)).length;
    expect(planted.filter((found) => found.length === 0)).toHaveLength(empty);
    expect(planted.flat()[0]).toMatch(/moves and is not hidden/);
  });
  test("a still that is gone", () => {
    expect(reducedMotionFaults(read("svg/master/once/lockup.svg").replace('class="st"', 'class="mo"'))).toContain("nothing is left to show");
  });
  test("strikes closer than 1.2 s", () => {
    const svg = read("svg/master/once/tile.svg");
    expect(strikes(svg)).toHaveLength(5);
    expect(closestStrikes(svg)).toBeGreaterThanOrEqual(1.2);
    // As the tile once was: every strike after the landing 0.12 s sooner.
    const first = strikes(svg)[1];
    const sooner = svg.replace(/keyTimes="([^"]*)"/g, (_, list: string) => {
      const times = list.split(";").map(Number);
      const inner = times.filter((t) => t > 0 && t < 1);
      return inner.length && inner[0] * 9 >= first - 0.001 ? `keyTimes="${times.map((t) => (t > 0 && t < 1 ? t - 0.12 / 9 : t).toFixed(4)).join(";")}"` : `keyTimes="${list}"`;
    });
    expect(closestStrikes(sooner)).toBeLessThan(1.2);
    expect(closestStrikes(sooner)).toBeGreaterThan(1);
  });
  test("a strike moved by its begin, or a begin the check cannot read", () => {
    const svg = read("svg/master/once/tile.svg");
    // Every fade that begins the second strike, 0.7 s later: 0.55 s before the third. (Nearer than 0.4 s, two strikes read as one.)
    const second = strikes(svg)[1];
    const later = svg.replace(/<animate\b[^>]*attributeName="opacity"[^>]*>/g, (tag) => {
      const dur = Number(/\sdur="([\d.]+)s"/.exec(tag)?.[1]);
      const times = (/\skeyTimes="([^"]*)"/.exec(tag)?.[1] ?? "").split(";").map((t) => Number(t) * dur);
      return times.some((t) => Math.abs(t - second) < 0.002) ? tag.replace('begin="0.00s"', 'begin="0.70s"') : tag;
    });
    expect(later).not.toBe(svg);
    expect(closestStrikes(later)).toBeLessThan(1.2);
    expect(() => strikes(svg.replaceAll('begin="0.00s"', 'begin="arrive.end"'))).toThrow(/not a plain number of seconds/);
  });
  test("a favicon of another size, or another picture in the .ico", () => {
    const [small, large] = ["favicon-16.png", "icon-512.png"].map((f) => readFileSync(path.join(SRC, "png", f)));
    expect(pngSize(small)).toBe("16x16");
    expect(pngSize(large)).toBe("512x512");
    expect(pngSize(Buffer.alloc(0))).toBe("not a PNG");
    expect(icoPictures(small)).toEqual([]);
    expect(icoPictures(Buffer.alloc(0))).toEqual([]);
  });
});

// The size each picture's name gives: favicon-16.png, og-1200x630.png.
test.each(all.filter((f) => f.endsWith(".png")))("%s has the size its name says", (f) => {
  const [, w, h = w] = /-(\d+)(?:x(\d+))?\.png$/.exec(f) ?? [];
  expect(pngSize(readFileSync(path.join(DIST, f)))).toBe(`${w}x${h}`);
});

test("favicon.ico holds the four favicon PNGs", () => {
  const held = icoPictures(readFileSync(path.join(DIST, "png/favicon.ico")));
  expect(held.map((p) => p.size)).toEqual(["16x16", "24x24", "32x32", "48x48"]);
  for (const { size, png } of held) expect(png.equals(readFileSync(path.join(DIST, `png/favicon-${size.split("x")[0]}.png`))), size).toBe(true);
});

// Every SVG in the kit: the package's, then the moving ones that stay in the repository.
describe.each([
  ...svgs.map((f) => ({ file: f, root: DIST, plays: /(^|\/)once\//.test(f) ? "once" : "never" })),
  // The moving symbols, which stay in the repository.
  ...onces.filter((f) => !svgs.includes(`once/${f}`)).map((f) => ({ file: `once/${f}`, root: SRC, plays: "once" })),
  ...loops.map((f) => ({ file: `loop/${f}`, root: SRC, plays: "again" })),
])("$file", ({ file, root, plays }) => {
  const text = readFileSync(path.join(root, file), "utf8");
  test("is a self-contained SVG: no script, event handler, style attribute or outside reference", () => {
    expect(text.startsWith("<svg ")).toBe(true);
    expect(text).not.toMatch(/<script|<foreignObject/i);
    expect(text).not.toMatch(/\son[a-z]+\s*=/i);
    expect(text).not.toMatch(/\sstyle\s*=/i);
    expect(text).not.toMatch(/@import/i);
    // Every reference stays inside the file. No backslash, so no CSS escape can spell url() or @import another way,
    // and none of the CSS or SVG forms that take an address as a plain string; hrefs and url() may only point at an id.
    expect(text).not.toContain("\\");
    expect(text).not.toMatch(/image-set\(|image\(|cross-fade\(|src\(|<!DOCTYPE|<!ENTITY|<\?xml-stylesheet|xml:base/i);
    for (const [, ref] of text.matchAll(/(?<![\w-])(?:[\w-]+:)?(?:href|src)\s*=\s*["']?([^"'\s>]*)/gi)) expect(ref).toMatch(/^#/);
    for (const [, ref] of text.matchAll(/url\(\s*["']?([^"')\s]*)/gi)) expect(ref).toMatch(/^#/);
  });
  test(
    plays === "never" ? "does not move" : `plays ${plays} and stops under reduced motion`,
    () => {
      const moves = /<animate/.test(text);
      expect(moves).toBe(plays !== "never");
      expect(text.includes("indefinite")).toBe(plays === "again");
      // Timings keep their precision: rounding keyTimes to a tenth of the loop once turned the letter-by-letter
      // electrocution into jumps of almost a second.
      // Every keyTimes list is checked on its own, so one precise attribute cannot vouch for a rounded one.
      if (moves) {
        expect(text).toContain("keyTimes=");
        expect(coarseKeyTimes(text)).toEqual([]);
      }
      if (moves) {
        // Light safety: strikes at least 1.2 s apart, the restart of a repeating file included.
        expect(closestStrikes(text)).toBeGreaterThanOrEqual(1.2);
        // Under reduced motion every moving layer (.mo) is hidden and the still (.st, hidden otherwise) shows.
        expect(reducedMotionFaults(text)).toEqual([]);
      }
      if (moves)
        expect(text).toContain(
          "<style>.st{display:none}@media (prefers-reduced-motion: reduce){.mo{display:none}.st{display:inline}}</style>",
        );
    },
  );
  test("stays within its size budget", () => {
    expect(statSync(path.join(root, file)).size).toBeLessThanOrEqual(
      plays === "never" ? 40_000 : 900_000,
    );
  });
});

test.each([
  ["once", onces],
  ["loop", loops],
])("%s/: index.json lists every file with its use, and only the lockups moving once ship", (folder, files) => {
  const listed: Record<string, string> = JSON.parse(readFileSync(path.join(SRC, folder, "index.json"), "utf8"));
  expect(Object.keys(listed).sort()).toEqual([...files].sort());
  for (const use of Object.values(listed)) expect(use.length).toBeGreaterThan(0);
  const shipped = folder === "once" ? files.filter((f) => f.endsWith("/lockup.svg")) : [];
  expect(all.filter((f) => f.startsWith(`${folder}/`)).sort()).toEqual(shipped.map((f) => `${folder}/${f}`).sort());
  for (const f of shipped) expect(index[`${folder}/${f}`]).toBe(listed[f]);
});

test("a GIF called once plays once", () => {
  const gifs = readdirSync(path.join(SRC, "motion")).filter((f) => f.endsWith(".gif"));
  expect(gifs).toEqual(["lockup-once.gif"]);
  for (const f of gifs) expect(gifPlaysOnce(readFileSync(path.join(SRC, "motion", f))), f).toBe(true);
});

// The platform uploads and filmed motion are for people: kept in the repository, out of the package.
describe("platform and motion files", () => {
  for (const [dir, ext] of [
    ["platforms", /\.png$/],
    ["motion", /\.(mp4|gif)$/],
  ] as const) {
    test(`${dir}: index.json lists every file, each has a use, and none ships in the package`, () => {
      const files = readdirSync(path.join(SRC, dir)).filter((f) => f !== "index.json").sort();
      const listed: Record<string, string> = JSON.parse(readFileSync(path.join(SRC, dir, "index.json"), "utf8"));
      expect(Object.keys(listed).sort()).toEqual(files);
      for (const f of files) {
        expect(f).toMatch(ext);
        expect(listed[f].length).toBeGreaterThan(0);
        expect(statSync(path.join(SRC, dir, f)).size).toBeLessThan(1_500_000);
      }
      expect(all.some((f) => f.startsWith(`${dir}/`))).toBe(false);
    });
  }
});
