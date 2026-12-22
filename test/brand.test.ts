// The Tankster AI logo kit, on the built @tanksterai/css (dist/brand). The kit is generated outside this repository
// (the private TanksterAI/logo-engine); these checks hold whatever it writes. Every file is listed in index.json with
// its use; nothing runs script or reaches the network; stills never move; every moving file plays once, stops under
// prefers-reduced-motion and falls back to its still; sizes stay small enough for a page or an <img>. The repeating
// files (src/brand/loop) stay out of the package and keep the same rules.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { describe, expect, test } from "vitest";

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
  "browser-relay",
  "cerberus-review",
  "currency-harness",
  "dionysus",
  "docket",
  "egress-proxy",
  "grit",
  "horae",
  "keymaster",
  "mcp-commerce",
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

test("the kit has the company logo's parts and all twenty products", () => {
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
    for (const f of ["symbol", "symbol-16", "symbol-24", "symbol-32", "lockup", "light/lockup", "once/symbol", "once/lockup", "light/once/lockup"])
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

// The keyTimes lists that have times inside the loop (not 0 or 1) and none of them with three decimals or more.
function coarseKeyTimes(svg: string): string[] {
  return Array.from(svg.matchAll(/\skeyTimes="([^"]*)"/g), (m) => m[1]).filter((list) => {
    const inner = list.split(";").map((t) => t.trim()).filter((t) => t !== "" && Number(t) !== 0 && Number(t) !== 1);
    return inner.length > 0 && inner.every((t) => (t.split(".")[1]?.length ?? 0) < 3);
  });
}

test("the timing check catches a rounded list beside a precise one", () => {
  expect(coarseKeyTimes('<a keyTimes="0;0.1234;1"/><b keyTimes="0;0.1;0.2;1"/>')).toEqual(["0;0.1;0.2;1"]);
});

const SRC = path.resolve(import.meta.dirname, "../packages/css/src/brand");
const loops = walk(path.join(SRC, "loop")).filter((f) => f.endsWith(".svg"));

// Every SVG in the kit: the package's, then the repeating ones that stay in the repository.
describe.each([
  ...svgs.map((f) => ({ file: f, root: DIST, plays: f.includes("/once/") ? "once" : "never" })),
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
      // Under reduced motion every moving layer (.mo) is hidden and the still (.st, hidden otherwise) shows.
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

test("loop: index.json lists every repeating file with its use, and none ships in the package", () => {
  const listed: Record<string, string> = JSON.parse(readFileSync(path.join(SRC, "loop/index.json"), "utf8"));
  expect(Object.keys(listed).sort()).toEqual([...loops].sort());
  for (const use of Object.values(listed)) expect(use.length).toBeGreaterThan(0);
  expect(all.some((f) => f.split("/").includes("loop"))).toBe(false);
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
