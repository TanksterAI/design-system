// This repository and its packages are public. Two checks keep other repositories' names out of what is
// committed and what is packed (after `npm run build`). It reads every tracked text file (lockfiles apart)
// and every file `npm pack` would put in each package, as it is on disk:
//
// 1. A TanksterAI/<repository> reference must be to a public repository. Other owners' references, and a
//    repository named without its owner, are not checked here.
// 2. No run of one, two or three words may be a name removed from here before, whether they are written with
//    spaces or hyphens, or sit inside a longer hyphenated word. Those are kept as SHA-256 hashes so this
//    file does not list them. A hash hides a name from a reader, not from someone who guesses it, so
//    add only names that this repository's public history already holds.
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

import { describe, expect, test } from "vitest"

const ROOT = path.resolve(import.meta.dirname, "..")
const PUBLIC_REPOSITORIES = new Set([".github", "adlc", "design-system", "grit", "skillscan"])
const REMOVED = new Set([
  "114ab73094f64d863f407fb9275b36c382512cea5248399b7a4053a50d19cf27",
  "161ccf789290df577194dd42ef969e5acbbef80760d0a09868d6338238d8baee",
  "32a676fad0ebc34af70b9f6f192eb86ed693d11b0bc232e48d718e50e000ba6c",
  "378f5d34e2b32cd02ba0f30039855bedbc0e1b7f3c7599dc47b2d9bec0aebbc7",
  "470272c2b077029b3ab121407d0adb66ebc8433513b4637f7d138217be0e34c7",
  "4bafd5e79109da823aba1fdbd87ca1ea3afbdeeb7f723fb8ee5f691b2fe0102d",
  "4fcd3bb9aeee894ae227c0327dac49cfd29373862f307b2ed592c19c59035cd5",
  "5253a637aa31beedfd6026955e8fbd47c9650df6ca75e007e84d78b857623525",
  "5c0b8cde1298714d440aba7186592a94dbbf46c9f1306ed8bbe0e9e980dbc8c2",
  "920eacb20d47ad9be854b159c9d9f5101da6972952fb29d2492a9f740719150b",
  "aade8a3f622147f785e83fad8b1bcec3f7f24011a4173f53ec20e33f9e8d3ac8",
  "b1f8e41d467deb5a22301b320e60366806d87c0b707c46447b754251a86409d6",
  "c242c43a13eb523ec02bb1de36d3d467947790e3f005eb7a9cefff357ca54101",
  "c6de3c105315372cbbc427cb3a96544cb9edc0f91b557deccfe10442fad08854",
  "c97d3a95e8e205050d4d67c4f747e1bf47a93f64f5aa981fcc2e11ece7a60090",
  "d3c20d30841e5f55fbe3fef99a5f116be8d05dab2ad9b527e35c90635b4df4cf",
  "e264ac70af4ff804ccf8f5e2fd126bdbfe149e6ca8d28875dfead4bd591d5391",
  "e631841f639a79a520663d329f500c1efdc6dc380cbad21ccde437262cd83c58",
  "efbc5ab80156e76c8896066f4304dc9d02f46a2265f049230555c86a170cef27",
  "f99d499bb049f6ad4382f2f0988e31d1461aa7cb8c5806d9b168d77728f5a900",
  "fc36a5e7716d67bb1aba12cb69b99073cabdb4328938b297c8595d753cb045b9",
])
const SKIP = /(^|\/)package-lock\.json$|\.(png|jpe?g|gif|webp|ico|woff2?)$/

const run = (command: string, args: string[], cwd: string) => execFileSync(command, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })

// What npm would pack, asked of npm itself, so no rule of its own about what it adds or leaves out.
const packed = ["tokens", "css", "react"].flatMap((name) => {
  const base = path.join("packages", name)
  const report = JSON.parse(run("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], path.join(ROOT, base))) as Record<string, { files: { path: string }[] }>
  return Object.values(report)[0].files.map((file) => path.join(base, file.path))
})
const sources = run("git", ["ls-files", "-z"], ROOT).split("\0").filter(Boolean)

// The checked sheet starts with a generated-file header whose reader fixes its marker word. That word is not
// counted as a name in two places only: the header itself, whole, on a file's first line; and the lines of
// the two files below that write or check that header, matched from the start of the line. It is read
// everywhere else, those files' comments included.
const HEADER_LINE = /^(\/\* )[a-z]+-generated: (?=generator=ember-glass-sheet source=@tanksterai\/css version=\S+ body-sha256=[0-9a-f]{64} \*\/(?:\n|$))/
const HEADER_WRITERS = new Map([
  [
    "packages/css/scripts/checked-sheet.mjs",
    [
      /^(\s*\/\^\\\/\\\* )[a-z]+-generated: (?=generator=ember-glass-sheet source=@tanksterai\\\/css version=)/gm,
      /^(\s*return `\/\* )[a-z]+-generated: (?=generator=\$\{ANCHOR_GENERATOR\} source=\$\{ANCHOR_SOURCE\} )/gm,
    ],
  ],
  [
    "test/checked-sheet.test.ts",
    [
      /^(\s*\/\^\(\\\/\\\*\|\\\/\\\/\|#\|<!--\) )[a-z]+-generated: (?=generator=\(\[a-z0-9\])/gm,
      /^(\s*`\/\* )[a-z]+-generated: (?=generator=ember-glass-sheet source=@tanksterai\/css version=\$\{version\} )/gm,
    ],
  ],
])

/** Every run of one to three neighbouring words, joined by hyphens, so "a b c" and "x-a-b-c" both read as "a-b-c". */
function candidates(text: string, file = ""): string[] {
  const forms = [HEADER_LINE, ...(HEADER_WRITERS.get(file) ?? [])]
  const unmarked = forms.reduce((rest, form) => rest.replace(form, "$1"), text)
  const words = unmarked.toLowerCase().match(/[a-z0-9]+/g) ?? []
  return words.flatMap((word, i) => [1, 2, 3].filter((size) => i + size <= words.length).map((size) => (size === 1 ? word : words.slice(i, i + size).join("-"))))
}
const hash = (word: string) => createHash("sha256").update(word).digest("hex")
const removedIn = (text: string, file: string) => [...new Set(candidates(text, file))].filter((word) => REMOVED.has(hash(word)))
// Not an npm scope: "@tanksterai/css" is a package, not a repository.
const privateReferences = (text: string) =>
  [...text.matchAll(/(?<!@)TanksterAI\/([A-Za-z0-9._-]+)/gi)].map((m) => m[1].toLowerCase().replace(/\.git$|\.+$/g, "")).filter((repo) => !PUBLIC_REPOSITORIES.has(repo))

describe("public names", () => {
  test("the packed files are there to be read", () => {
    for (const file of ["packages/css/AGENTS.md", "packages/css/dist/spark.mjs"]) expect(packed).toContain(file)
  })

  test("no packed or committed text refers to a private repository or a removed name", () => {
    const read = [...new Set([...packed, ...sources])].filter((file) => !SKIP.test(file) && existsSync(path.join(ROOT, file)))
    const found = read.flatMap((file) => {
      const text = readFileSync(path.join(ROOT, file), "utf8")
      const names = [...privateReferences(text), ...removedIn(text, file)]
      // The names are not printed: CI logs are public.
      return names.length ? [`${file}: ${names.length}`] : []
    })
    expect(found).toEqual([])
  })

  test("the checks see a reference and a name written as several words", () => {
    for (const owner of ["TanksterAI", "tanksterai"]) expect(privateReferences([owner, "some-private-thing"].join("/"))).toHaveLength(1)
    expect(privateReferences("https://github.com/tanksterai/Design-System.git")).toEqual([])
    expect(privateReferences(["@tanksterai", "css"].join("/"))).toEqual([])
    expect(candidates("The Some Thing, a some-thing")).toEqual(expect.arrayContaining(["some-thing"]))
    expect(candidates("Some Other Thing")).toContain("some-other-thing")
    expect(candidates("an old-some-thing-here")).toEqual(expect.arrayContaining(["some-thing", "old-some-thing"]))
  })

  test("only the checked sheet's own header marker is not counted as a name", () => {
    const header = `/* thing-generated: generator=ember-glass-sheet source=@tanksterai/css version=1.2.3 body-sha256=${"0".repeat(64)} */\nbody`
    expect(candidates(header)).not.toContain("thing")
    // The same words anywhere else are read: in prose, in a shortened header, or in a header below the first line.
    for (const text of ["An old-some-thing-generated: generator=a example.", "thing-generated: generator=ember-glass-sheet", `words\n${header}`, "a `thing-generated` header"])
      expect(candidates(text)).toContain("thing")
  })

  test.each([
    [
      "packages/css/scripts/checked-sheet.mjs",
      [
        String.raw`  /^\/\* thing-generated: generator=ember-glass-sheet source=@tanksterai\/css version=(\S+) `,
        "  return `/* thing-generated: generator=${ANCHOR_GENERATOR} source=${ANCHOR_SOURCE} version=${version} ",
      ],
    ],
    [
      "test/checked-sheet.test.ts",
      [
        String.raw`  /^(\/\*|\/\/|#|<!--) thing-generated: generator=([a-z0-9][a-z0-9-]{0,39}) `,
        "      `/* thing-generated: generator=ember-glass-sheet source=@tanksterai/css version=${version} body-sha256=",
      ],
    ],
  ])("%s skips the marker only where it writes or checks the header", (writer, lines) => {
    for (const line of lines) {
      expect(candidates(line, writer)).not.toContain("thing")
      expect(candidates(line, "README.md")).toContain("thing")
      expect(candidates(`// as in: ${line.trim()}`, writer)).toContain("thing")
    }
    for (const prose of ["// An old-some-thing-generated: generator=a example.", "thing-generated: generator=", "the thing-generated header"])
      expect(candidates(prose, writer)).toContain("thing")
  })
})
