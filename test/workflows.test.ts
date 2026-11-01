// The workflows' safety rules, checked on the files themselves and, for the branch guards and the
// publish steps, by running their scripts: release runs only on main; the commit-back workflows
// (lockfiles, update-baselines) refuse main and the Version packages branch; the jobs that run
// dependency code or third-party actions can only read; publishing is safe to re-run after a partial
// release; every job runs bash; and every action and reusable workflow is pinned to a commit.
import { execFileSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"

import { describe, expect, test } from "vitest"

const DIR = path.resolve(import.meta.dirname, "../.github/workflows")
const read = (file: string) => readFileSync(path.join(DIR, file), "utf8")

/** The jobs of a workflow, by id, as text (this repository writes jobs at two spaces' indent). */
function jobs(text: string): Record<string, string> {
  const body = text.slice(text.indexOf("\njobs:\n") + 7)
  const out: Record<string, string> = {}
  const starts = [...body.matchAll(/^ {2}([\w-]+):\n/gm)]
  starts.forEach((m, i) => {
    out[m[1]] = body.slice(m.index, starts[i + 1]?.index ?? body.length)
  })
  return out
}

/** The steps of a job, in order, as text. */
function steps(job: string): string[] {
  return job.split(/\n(?= {6}- )/).slice(1)
}

/** A step's `run: |` script, dedented. */
function script(step: string): string {
  const lines = step.split("\n")
  const at = lines.findIndex((l) => /^\s+run: \|\s*$/.test(l))
  if (at < 0) throw new Error(`no run block in:\n${step}`)
  const block = lines.slice(at + 1).filter((l, i, all) => l.trim() !== "" || i < all.length - 1)
  const indent = Math.min(...block.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length))
  return block.map((l) => l.slice(indent)).join("\n")
}

/** Runs a guard script with the given environment; returns its exit code. */
function exitCode(code: string, env: Record<string, string>): number {
  try {
    execFileSync("bash", ["-euo", "pipefail", "-c", code], { env: { PATH: process.env.PATH ?? "", ...env }, stdio: "pipe" })
    return 0
  } catch (e) {
    return (e as { status: number }).status
  }
}

const GUARD = "Refuse main and the Version packages branch"

/** The step of a job with this name. */
function step(job: string, name: string): string {
  const found = steps(job).find((s) => s.includes(`name: ${name}\n`))
  if (!found) throw new Error(`no step "${name}"`)
  return found
}

/** Runs a step's script in `cwd` with fake commands first on PATH; returns its exit code and output. */
function run(code: string, cwd: string, env: Record<string, string>) {
  try {
    const out = execFileSync("bash", ["-euo", "pipefail", "-c", code], {
      cwd,
      env: { PATH: `${path.join(cwd, ".bin")}:${process.env.PATH ?? ""}`, HOME: cwd, RUNNER_TEMP: cwd, ...env },
      stdio: "pipe",
      encoding: "utf8",
    })
    return { code: 0, out }
  } catch (e) {
    const err = e as { status: number; stdout: string; stderr: string }
    return { code: err.status, out: `${err.stdout}${err.stderr}` }
  }
}

function fake(cwd: string, name: string, body: string) {
  mkdirSync(path.join(cwd, ".bin"), { recursive: true })
  writeFileSync(path.join(cwd, ".bin", name), `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`)
  chmodSync(path.join(cwd, ".bin", name), 0o755)
}

const git = (cwd: string, ...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim()

describe("release.yml", () => {
  const all = jobs(read("release.yml"))

  test("the plan job refuses any ref but main before anything else", () => {
    const [first] = steps(all.plan).filter((s) => !/actions\/checkout@/.test(s))
    expect(first).toContain("name: Only main releases")
    const guard = script(first)
    expect(exitCode(guard, { GITHUB_REF: "refs/heads/main" })).toBe(0)
    for (const ref of ["refs/heads/feat/x", "refs/heads/changeset-release/main", "refs/tags/@tanksterai/css@1.0.0"]) {
      expect(exitCode(guard, { GITHUB_REF: ref }), ref).toBe(1)
    }
  })

  test("every job that versions, publishes, tags or releases runs only on main", () => {
    for (const name of ["version", "version-pr", "gates", "publish"]) {
      expect(all[name], name).toMatch(/\n {4}if: [^\n]*github\.ref == 'refs\/heads\/main'/)
    }
  })

  test("the versioning job runs dependency code with read-only permissions; the job that writes runs none", () => {
    expect(all.version).toMatch(/permissions:\n {6}contents: read\n(?! {6}\w)/)
    expect(all.version).toContain("npm run version-packages")
    expect(all["version-pr"]).toMatch(/contents: write/)
    expect(all["version-pr"]).not.toMatch(/\bnpm\b|\bnpx\b|\bnode\b/)
  })

  test("the versioning job checks out the full history, which changeset version needs without credentials", () => {
    // In a shallow clone, changeset version runs `git fetch --deepen` to find the commits that added
    // the changesets, and the job keeps no credentials: the first release failed exactly so.
    const [checkout] = steps(all.version).filter((s) => /actions\/checkout@/.test(s))
    expect(checkout).toMatch(/\n {10}persist-credentials: false(\n|$)/)
    expect(checkout).toMatch(/\n {10}fetch-depth: 0(\n|$)/)
  })
})

describe("the commit-back workflows never push to main or the Version packages branch", () => {
  const cases: [string, string][] = [
    ["lockfiles.yml", "lockfile"],
    ["update-baselines.yml", "screenshots"],
    ["update-baselines.yml", "commit"],
  ]

  test.each(cases)("%s (%s) refuses them as its first step", (file, job) => {
    const [first] = steps(jobs(read(file))[job])
    expect(first, `${file} ${job}`).toContain(`name: ${GUARD}`)
    const guard = script(first)
    for (const branch of ["main", "changeset-release/main", "changeset-release/anything"]) {
      expect(exitCode(guard, { BRANCH: branch }), branch).toBe(1)
    }
    for (const branch of ["feat/packages-v1", "renovate/vitest", "maintain"]) {
      expect(exitCode(guard, { BRANCH: branch }), branch).toBe(0)
    }
  })
})

test("every action and reusable workflow is pinned to a full commit SHA", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".yml"))
  expect(files.length).toBeGreaterThan(5)
  for (const file of files) {
    for (const [, ref] of read(file).matchAll(/^\s*(?:- )?uses: ([^\s#]+)/gm)) {
      expect(ref, `${file}: ${ref}`).toMatch(/@[0-9a-f]{40}$/)
    }
  }
})

test("every workflow with a container job runs bash, which has pipefail (a container's default sh does not)", () => {
  const files = readdirSync(DIR).filter((f) => f.endsWith(".yml") && /\n {4}container:\n/.test(read(f)))
  expect(files.sort()).toEqual(["ci.yml", "release.yml", "update-baselines.yml"])
  for (const file of files) expect(read(file), file).toMatch(/\ndefaults:\n {2}run:\n(?: {4}#[^\n]*\n)* {4}shell: bash\n/)
})

describe("release.yml publishes safely, and finishes a partial release when run again", () => {
  const all = jobs(read("release.yml"))
  const VERSION = "1.0.0"
  const NAMES = ["tokens", "css", "react"]

  test("the SBOM is taken in a job that can only read; the publish job runs no third-party action", () => {
    expect(all.sbom).toMatch(/permissions:\n {6}contents: read\n(?! {6}\w)/)
    expect(all.sbom).toContain("uses: anchore/sbom-action@")
    const actions = [...all.publish.matchAll(/uses: ([\w/-]+)@/g)].map((m) => m[1])
    expect(new Set(actions)).toEqual(new Set(["actions/checkout", "actions/setup-node", "actions/download-artifact"]))
    expect(all.publish).toMatch(/needs: \[plan, gates, sbom\]/)
  })

  test("the plan counts a version as released only when its tag and its GitHub Release both exist", () => {
    const decide = script(step(all.plan, "Decide"))
    /** The plan for a checkout at `version` with these pending changesets, tag and Release. */
    const plan = (o: { version?: string; pending?: boolean; tag?: boolean; release?: boolean | "error" }) => {
      const dir = mkdtempSync(path.join(tmpdir(), "plan-"))
      const version = o.version ?? VERSION
      for (const name of NAMES) {
        mkdirSync(path.join(dir, "packages", name), { recursive: true })
        writeFileSync(path.join(dir, "packages", name, "package.json"), JSON.stringify({ version }))
      }
      mkdirSync(path.join(dir, ".changeset"))
      writeFileSync(path.join(dir, ".changeset/README.md"), "")
      if (o.pending) writeFileSync(path.join(dir, ".changeset/next.md"), "---\n---\n")
      git(dir, "init", "-q")
      git(dir, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "x")
      if (o.tag) git(dir, "tag", `@tanksterai/css@${version}`)
      const view = o.release === "error" ? 'echo "HTTP 502" >&2; exit 1' : o.release ? "exit 0" : 'echo "release not found" >&2; exit 1'
      fake(dir, "gh", `[ "$1 $2" = "release view" ] && { ${view}; }`)
      const out = path.join(dir, "out")
      const r = run(decide, dir, { GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: path.join(dir, "summary") })
      return r.code === 0 ? /mode=(\w+)/.exec(readFileSync(out, "utf8"))![1] : `exit ${r.code}`
    }
    expect(plan({ tag: true, release: true })).toBe("none")
    expect(plan({ tag: true, release: false })).toBe("publish")
    expect(plan({ tag: false, release: true })).toBe("publish")
    expect(plan({})).toBe("publish")
    expect(plan({ pending: true, tag: true, release: true })).toBe("version")
    expect(plan({ version: "0.0.0" })).toBe("none")
    expect(plan({ tag: true, release: "error" })).toBe("exit 1")
  })

  /** A temporary directory with the three tarballs and their SHA256SUMS, and a fake registry. */
  function assets() {
    const dir = mkdtempSync(path.join(tmpdir(), "release-"))
    mkdirSync(path.join(dir, "release-assets"))
    mkdirSync(path.join(dir, "registry"))
    for (const name of NAMES) writeFileSync(path.join(dir, "release-assets", `tanksterai-${name}-${VERSION}.tgz`), `tarball of ${name}`)
    execFileSync("bash", ["-c", "sha256sum ./*.tgz | sed 's# \\./# #' > SHA256SUMS"], { cwd: path.join(dir, "release-assets") })
    // npm view <spec> dist.integrity, and npm publish <file>, against registry/.
    fake(
      dir,
      "npm",
      `reg="$PWD/registry"
key() { echo "$1" | tr '/@' '__'; }
case "$1" in
  view)
    [ -f "$reg/down" ] && { echo "npm error code E500" >&2; exit 1; }
    [ -f "$reg/$(key "$2")" ] && { cat "$reg/$(key "$2")"; exit 0; }
    echo "npm error code E404" >&2; exit 1 ;;
  publish)
    echo "publish $(basename "$2")" >> "$reg/log"
    base=$(basename "$2" .tgz); rest=\${base#tanksterai-}
    echo "sha512-$(openssl dgst -sha512 -binary "$2" | base64 -w0)" > "$reg/$(key "@tanksterai/\${rest%-*}@\${base##*-}")" ;;
esac`,
    )
    return dir
  }
  const sri = (dir: string, name: string) =>
    execFileSync("bash", ["-c", `echo "sha512-$(openssl dgst -sha512 -binary "release-assets/tanksterai-${name}-${VERSION}.tgz" | base64 -w0)"`], { cwd: dir, encoding: "utf8" }).trim()
  const published = (dir: string) => {
    try {
      return readFileSync(path.join(dir, "registry/log"), "utf8").trim().split("\n")
    } catch {
      return []
    }
  }
  const publish = script(step(all.publish, "Publish to GitHub Packages"))

  test("publishes all three when none is on the registry, and checks each integrity", () => {
    const dir = assets()
    const r = run(publish, dir, { VERSION })
    expect(r.code, r.out).toBe(0)
    expect(published(dir)).toEqual(NAMES.map((n) => `publish tanksterai-${n}-${VERSION}.tgz`))
    const integrity = JSON.parse(readFileSync(path.join(dir, "release-assets/integrity.json"), "utf8"))
    expect(integrity["@tanksterai/css"]).toBe(sri(dir, "css"))
  })

  test("after a partial publish, publishes only what is missing", () => {
    const dir = assets()
    writeFileSync(path.join(dir, "registry", `_tanksterai_tokens_${VERSION}`), sri(dir, "tokens"))
    const r = run(publish, dir, { VERSION })
    expect(r.code, r.out).toBe(0)
    expect(r.out).toContain(`@tanksterai/tokens@${VERSION} is already published from exactly this tarball`)
    expect(published(dir)).toEqual([`publish tanksterai-css-${VERSION}.tgz`, `publish tanksterai-react-${VERSION}.tgz`])
  })

  test("publishes nothing when one version is already there with a different integrity", () => {
    const dir = assets()
    writeFileSync(path.join(dir, "registry", `_tanksterai_react_${VERSION}`), "sha512-something-else")
    const r = run(publish, dir, { VERSION })
    expect(r.code).toBe(1)
    expect(r.out).toContain("a published version cannot be replaced")
    expect(published(dir)).toEqual([])
  })

  test("publishes nothing when the registry cannot be asked", () => {
    const dir = assets()
    writeFileSync(path.join(dir, "registry", "down"), "")
    const r = run(publish, dir, { VERSION })
    expect(r.code).toBe(1)
    expect(r.out).toContain("Could not ask GitHub Packages")
    expect(published(dir)).toEqual([])
  })

  /** A clone with one commit, its origin a local bare repository; gh is a no-op. */
  function repo() {
    const dir = mkdtempSync(path.join(tmpdir(), "tags-"))
    git(dir, "init", "-q", "--bare", "origin.git")
    git(dir, "clone", "-q", path.join(dir, "origin.git"), "work")
    const work = path.join(dir, "work")
    git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "release")
    git(work, "push", "-q", "origin", "HEAD")
    fake(work, "gh", 'echo "gh $*" >> "$PWD/.bin/gh.log"')
    return { work, sha: git(work, "rev-parse", "HEAD") }
  }
  const remoteTags = (work: string) => git(work, "ls-remote", "--tags", "origin").split("\n").filter(Boolean).length
  const tagging = script(step(all.publish, "Tag each package"))

  test("tags each package once, and a re-run on the same commit is a no-op", () => {
    const { work, sha } = repo()
    const first = run(tagging, work, { VERSION, GITHUB_SHA: sha })
    expect(first.code, first.out).toBe(0)
    expect(git(work, "ls-remote", "--tags", "origin")).toContain(`refs/tags/@tanksterai/css@${VERSION}`)
    const before = remoteTags(work)
    expect(before).toBeGreaterThanOrEqual(3)
    const again = run(tagging, work, { VERSION, GITHUB_SHA: sha })
    expect(again.code, again.out).toBe(0)
    expect(again.out).toContain("already exists on this commit")
    expect(remoteTags(work)).toBe(before)
  })

  test("refuses when a tag already points at another commit", () => {
    const { work, sha } = repo()
    expect(run(tagging, work, { VERSION, GITHUB_SHA: sha }).code).toBe(0)
    git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", "later")
    const r = run(tagging, work, { VERSION, GITHUB_SHA: git(work, "rev-parse", "HEAD") })
    expect(r.code).toBe(1)
    expect(r.out).toContain(`already exists on ${sha}`)
  })

  /** The assets the Release step uploads, an SBOM, and a fake gh whose Release may already exist. */
  function releaseDir(exists: boolean) {
    const dir = assets()
    symlinkSync(path.resolve(import.meta.dirname, "../scripts"), path.join(dir, "scripts"))
    writeFileSync(path.join(dir, "release-assets/integrity.json"), "{}")
    mkdirSync(path.join(dir, "sbom"))
    writeFileSync(path.join(dir, "sbom", `tankster-ui-${VERSION}.spdx.json`), "{}")
    execFileSync("bash", ["-c", "sha256sum ./*.spdx.json | sed 's# \\./# #' > SBOM.sha256"], { cwd: path.join(dir, "sbom") })
    if (exists) writeFileSync(path.join(dir, "release-exists"), "")
    fake(
      dir,
      "gh",
      `echo "gh $*" >> "$PWD/gh.log"
if [ "$1 $2" = "release view" ]; then
  [ -f "$PWD/release-exists" ] || { echo "release not found" >&2; exit 1; }
  case "$*" in *--json*) echo "https://example.invalid/release" ;; esac
fi
if [ "$1 $2" = "release create" ]; then touch "$PWD/release-exists"; fi`,
    )
    return dir
  }
  const releasing = script(step(all.publish, "GitHub Release with the changelog, SBOM and checksums"))
  const ghLog = (dir: string) => readFileSync(path.join(dir, "gh.log"), "utf8")

  test("creates the Release on the existing tag, with only the checked assets", () => {
    const dir = releaseDir(false)
    const r = run(releasing, dir, { VERSION, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: path.join(dir, "out") })
    expect(r.code, r.out).toBe(0)
    const create = ghLog(dir).split("\n").find((l) => l.startsWith("gh release create"))!
    expect(create).toContain("--verify-tag")
    for (const name of NAMES) expect(create).toContain(`release-assets/tanksterai-${name}-${VERSION}.tgz`)
    expect(create).toContain(`sbom/tankster-ui-${VERSION}.spdx.json`)
    expect(create).toContain("release-assets/SHA256SUMS")
  })

  test("completes an existing Release instead of skipping it", () => {
    const dir = releaseDir(true)
    const r = run(releasing, dir, { VERSION, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: path.join(dir, "out") })
    expect(r.code, r.out).toBe(0)
    expect(ghLog(dir)).toMatch(/gh release upload @tanksterai\/css@1\.0\.0 --repo o\/r --clobber /)
    expect(ghLog(dir)).not.toContain("gh release create")
  })

  test("uploads nothing when an asset changed after it was checked", () => {
    const dir = releaseDir(false)
    writeFileSync(path.join(dir, "release-assets", `tanksterai-css-${VERSION}.tgz`), "tampered")
    const r = run(releasing, dir, { VERSION, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: path.join(dir, "out") })
    expect(r.code).not.toBe(0)
    expect(() => ghLog(dir)).toThrow()
  })
})
