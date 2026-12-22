// The pictures a reviewer looks at: for every visual baseline changed since the base, <name>.old.png,
// <name>.new.png and <name>.diff.png (changed pixels in magenta over a faded copy of the new one), and
// an index.md listing them. <name> is the baseline's path under __screenshots__ without ".png". Beside
// them, comparison.json holds exactly which pictures these are: baseline-record.mjs records that. An added baseline has only .new.png, a deleted one only .old.png.
//
// Usage: node scripts/baseline-images.mjs [--base origin/main] [--out build/visual-review]
// Fetch and merge the base into the branch first (CI checks the merged result), and pass an empty or
// missing directory as --out.
import { execFileSync } from "node:child_process"
import { mkdirSync, readdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { parseArgs } from "node:util"
import { crc32, deflateSync, inflateSync } from "node:zlib"

import { changesSince, git, recorded, SHOTS } from "./baseline-gate.mjs"

/**
 * Decodes what Chromium's screenshots are (8 bits a channel, RGB or RGBA, not interlaced) to RGBA.
 * @param {Buffer} png
 */
export function decodePng(png) {
  let width = 0
  let height = 0
  let channels = 0
  /** @type {Buffer[]} */
  const data = []
  for (let at = 8; at < png.length; at += 12 + png.readUInt32BE(at)) {
    const type = png.toString("latin1", at + 4, at + 8)
    const body = png.subarray(at + 8, at + 8 + png.readUInt32BE(at))
    if (type === "IHDR") {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      channels = body[9] === 2 ? 3 : body[9] === 6 ? 4 : 0
      if (body[8] !== 8 || !channels || body[12] !== 0) throw new Error("only 8-bit RGB or RGBA PNGs without interlacing are compared")
    } else if (type === "IDAT") data.push(body)
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0
      const up = y ? pixels[(y - 1) * stride + x] : 0
      const corner = y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0
      const guess = left + up - corner
      const [a, b, c] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)]
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner
      pixels[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, left, up, (left + up) >> 1, paeth][filter]
    }
  }
  const rgba = Buffer.alloc(width * height * 4, 255)
  for (let i = 0; i < width * height; i++) pixels.copy(rgba, i * 4, i * channels, (i + 1) * channels)
  return { width, height, rgba }
}

/** @param {{ width: number, height: number, rgba: Buffer }} image */
export function encodePng({ width, height, rgba }) {
  /** @param {string} type @param {Buffer} body */
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length)
    out.writeUInt32BE(body.length, 0)
    out.write(type, 4, "latin1")
    body.copy(out, 8)
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 6, 0, 0, 0], 8)
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4)
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))])
}

/**
 * Every pixel that differs at all, or is in only one of the two, in magenta over the faded new picture.
 * @param {Buffer} before
 * @param {Buffer} after
 */
export function diffPng(before, after) {
  const a = decodePng(before)
  const b = decodePng(after)
  const width = Math.max(a.width, b.width)
  const height = Math.max(a.height, b.height)
  const rgba = Buffer.alloc(width * height * 4, 255)
  let changed = 0
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4
      const inA = x < a.width && y < a.height
      const inB = x < b.width && y < b.height
      const i = (y * a.width + x) * 4
      const j = (y * b.width + x) * 4
      // In neither picture (their sizes differ both ways): nothing to compare.
      if (!inA && !inB) continue
      if (!inA || !inB || a.rgba.readUInt32BE(i) !== b.rgba.readUInt32BE(j)) {
        changed++
        rgba.set([255, 0, 255], at)
      } else {
        const grey = 192 + Math.round((b.rgba[j] + b.rgba[j + 1] + b.rgba[j + 2]) / 12)
        rgba.fill(grey, at, at + 3)
      }
    }
  }
  return { png: encodePng({ width, height, rgba }), changed, sizes: `${a.width}x${a.height} to ${b.width}x${b.height}` }
}

function main() {
  const { values } = parseArgs({ options: { base: { type: "string", default: "origin/main" }, out: { type: "string", default: "build/visual-review" } } })
  const cwd = git(process.cwd(), "rev-parse", "--show-toplevel").trim()
  const base = git(cwd, "merge-base", values.base, "HEAD").trim()
  if (base !== git(cwd, "rev-parse", `${values.base}^{commit}`).trim()) {
    throw new Error(`this branch does not hold all of ${values.base}: merge ${values.base} into it first, as CI compares the merged result`)
  }
  const out = path.resolve(values.out)
  mkdirSync(out, { recursive: true })
  if (readdirSync(out).length) throw new Error(`${out} is not empty: pictures of an earlier run would be mistaken for these`)
  const changes = changesSince(cwd, base, SHOTS)
  const lines = [`# ${changes.length} baseline(s) changed since ${base}`, ""]
  /** @param {string} sha */
  const blob = (sha) => execFileSync("git", ["cat-file", "blob", sha], { cwd, maxBuffer: 64 * 1024 * 1024 })
  for (const change of changes) {
    // The whole path under __screenshots__: two directories may hold a picture of the same name.
    const name = path.posix.relative(SHOTS, change.path).replace(/\.png$/, "")
    mkdirSync(path.dirname(path.join(out, name)), { recursive: true })
    const before = change.status === "A" ? null : blob(change.oldSha)
    const after = change.status === "D" ? null : blob(change.newSha)
    if (before) writeFileSync(path.join(out, `${name}.old.png`), before)
    if (after) writeFileSync(path.join(out, `${name}.new.png`), after)
    let note = before ? "deleted" : "added"
    if (before && after) {
      const diff = diffPng(before, after)
      writeFileSync(path.join(out, `${name}.diff.png`), diff.png)
      note = `changed: ${diff.changed} pixel(s), ${diff.sizes}`
    }
    lines.push(`- ${name}: ${note}`)
  }
  writeFileSync(path.join(out, "index.md"), `${lines.join("\n")}\n`)
  const comparison = { base, changes: Object.fromEntries(changes.map((c) => [c.path, recorded(c)])) }
  writeFileSync(path.join(out, "comparison.json"), `${JSON.stringify(comparison, null, 2)}\n`)
  console.log(lines.join("\n"))
  console.log(`\nPictures in ${out}`)
}

if (process.argv[1] && import.meta.filename === path.resolve(process.argv[1])) main()
