// The Tankster AI logo kit, on the built @tanksterai/css (dist/brand). The kit is generated outside this repository
// (the private TanksterAI/logo-engine); these checks hold whatever it writes. Every file is listed in index.json with
// its use; nothing runs script or reaches the network; stills never move; every moving file stops under
// prefers-reduced-motion and falls back to its still; sizes stay small enough for a page or an <img>.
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

test("index.json lists every packaged file (SVG and PNG) with its use, and nothing else", () => {
  const packaged = all.filter((f) => f !== "index.json");
  expect(Object.keys(index).sort()).toEqual(packaged.sort());
  for (const use of Object.values(index)) expect(use.length).toBeGreaterThan(0);
});

// Named, not counted: a product dropped, renamed or swapped for another fails.
const PRODUCTS = [
  "attache",
  "browser-relay",
  "cerberus-review",
  "dionysus",
  "grit",
  "horae",
  "keymaster",
  "mcp-commerce",
  "mcp-trust",
  "night-ledger",
  "portfolio-watch",
  "quarterdeck",
  "tankster-ui",
  "trading-agent-guard",
];

test("the kit has the master's parts and all fourteen products", () => {
  for (const f of [
    "mark",
    "tile",
    "avatar-square",
    "avatar-circle",
    "lockup",
    "stacked",
  ])
    expect(svgs).toContain(`svg/master/${f}.svg`);
  const products = new Set(
    svgs
      .filter((f) => f.startsWith("svg/products/"))
      .map((f) => f.split("/")[2]),
  );
  expect([...products].sort()).toEqual(PRODUCTS);
  for (const p of PRODUCTS)
    for (const f of ["symbol", "symbol-animated", "lockup", "lockup-animated"])
      expect(svgs).toContain(`svg/products/${p}/${f}.svg`);
  for (const f of [
    "favicon-16",
    "favicon-32",
    "apple-touch-icon-180",
    "icon-192",
    "icon-512",
    "og-1200x630",
  ])
    expect(all).toContain(`png/${f}.png`);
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

describe.each(svgs)("%s", (file) => {
  const text = readFileSync(path.join(DIST, file), "utf8");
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
    file.includes("-animated") ? "stops under reduced motion" : "does not move",
    () => {
      const moves = /<animate/.test(text);
      expect(moves).toBe(file.includes("-animated"));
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
    expect(statSync(path.join(DIST, file)).size).toBeLessThanOrEqual(
      file.includes("-animated") ? 900_000 : 40_000,
    );
  });
});

// The platform uploads and filmed motion are for people: kept in the repository, out of the package.
describe("platform and motion files", () => {
  const SRC = path.resolve(import.meta.dirname, "../packages/css/src/brand");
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
