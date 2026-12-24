// This repository and its packages are public. Two checks keep other repositories' names out of what is
// committed and what is packed (after `npm run build`):
//
// 1. An owner/repository reference must be to a public repository.
// 2. No word, or pair of words, may be a name removed from here before. Those are kept as SHA-256 hashes so
//    this file does not list them. A hash hides a name from a reader, not from someone who guesses it, so
//    add only names that this repository's public history already holds.
import { createHash } from "node:crypto"
import { readdirSync, readFileSync, statSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const PUBLIC_REPOSITORIES = new Set([".github", "adlc", "design-system", "grit", "skillscan"])
const REMOVED = new Set([
  "114ab73094f64d863f407fb9275b36c382512cea5248399b7a4053a50d19cf27",
  "161ccf789290df577194dd42ef969e5acbbef80760d0a09868d6338238d8baee",
  "378f5d34e2b32cd02ba0f30039855bedbc0e1b7f3c7599dc47b2d9bec0aebbc7",
  "470272c2b077029b3ab121407d0adb66ebc8433513b4637f7d138217be0e34c7",
  "5253a637aa31beedfd6026955e8fbd47c9650df6ca75e007e84d78b857623525",
  "920eacb20d47ad9be854b159c9d9f5101da6972952fb29d2492a9f740719150b",
  "c242c43a13eb523ec02bb1de36d3d467947790e3f005eb7a9cefff357ca54101",
  "c97d3a95e8e205050d4d67c4f747e1bf47a93f64f5aa981fcc2e11ece7a60090",
  "d3c20d30841e5f55fbe3fef99a5f116be8d05dab2ad9b527e35c90635b4df4cf",
  "e264ac70af4ff804ccf8f5e2fd126bdbfe149e6ca8d28875dfead4bd591d5391",
  "e631841f639a79a520663d329f500c1efdc6dc380cbad21ccde437262cd83c58",
  "efbc5ab80156e76c8896066f4304dc9d02f46a2265f049230555c86a170cef27",
  "f99d499bb049f6ad4382f2f0988e31d1461aa7cb8c5806d9b168d77728f5a900",
  "fc36a5e7716d67bb1aba12cb69b99073cabdb4328938b297c8595d753cb045b9",
])
const TEXT = /\.(c|m)?(j|t)sx?$|\.(json|md|mdx|css|html|ya?ml|txt|toml|svg)$|(^|\/)(LICENSE|NOTICE)$/

/** Every text file under a path, leaving out installed packages and binaries. */
function files(rel: string): string[] {
  const at = path.join(ROOT, rel)
  if (statSync(at).isFile()) return TEXT.test(rel) ? [rel] : []
  return readdirSync(at).flatMap((name) => (name === "node_modules" ? [] : files(path.join(rel, name))))
}

// What each package packs (its manifest and its `files`), then the sources a reader of the repository sees.
const packed = ["tokens", "css", "react"].flatMap((name) => {
  const base = path.join("packages", name)
  const manifest = JSON.parse(readFileSync(path.join(ROOT, base, "package.json"), "utf8")) as { files: string[] }
  return ["package.json", ...manifest.files].flatMap((entry) => files(path.join(base, entry)))
})
const sources = [
  ".changeset", ".github", "drift", "scripts", "stories", "test", "CLAUDE.md", "README.md",
  ...["tokens", "css", "react"].flatMap((name) => ["CHANGELOG.md", "scripts", "src", "tokens"].map((d) => `packages/${name}/${d}`)),
].flatMap((entry) => {
  try {
    return files(entry)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
})

/** The words of a text, and each neighbouring pair joined by a hyphen, so "a b" reads as "a-b". */
function candidates(text: string): string[] {
  const words = text.toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) ?? []
  return words.flatMap((word, i) => (i + 1 < words.length ? [word, `${word}-${words[i + 1]}`] : [word]))
}
const hash = (word: string) => createHash("sha256").update(word).digest("hex")
const removedIn = (text: string) => [...new Set(candidates(text))].filter((word) => REMOVED.has(hash(word)))
const privateReferences = (text: string) =>
  [...text.matchAll(/TanksterAI\/([A-Za-z0-9._-]+)/g)].map((m) => m[1].replace(/\.git$|\.+$/g, "")).filter((repo) => !PUBLIC_REPOSITORIES.has(repo))

describe("public names", () => {
  test("the packed files are there to be read", () => {
    for (const file of ["packages/css/AGENTS.md", "packages/css/dist/spark.mjs"]) expect(packed).toContain(file)
  })

  test("no packed or committed text refers to a private repository or a removed name", () => {
    const found = [...new Set([...packed, ...sources])].flatMap((file) => {
      const text = readFileSync(path.join(ROOT, file), "utf8")
      const names = [...privateReferences(text), ...removedIn(text)]
      // The names are not printed: CI logs are public.
      return names.length ? [`${file}: ${names.length}`] : []
    })
    expect(found).toEqual([])
  })

  test("the checks see a reference and a name written as two words", () => {
    expect(privateReferences(["TanksterAI", "some-private-thing"].join("/"))).toHaveLength(1)
    expect(privateReferences("https://github.com/TanksterAI/design-system.git")).toEqual([])
    expect(candidates("The Some Thing, a some-thing")).toEqual(expect.arrayContaining(["some-thing"]))
  })
})
