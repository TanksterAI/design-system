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
    for (const name of ["version", "version-pr", "gates", "sbom", "publish", "release"]) {
      // The job's `if:`, on one line or folded over several.
      const condition = /\n {4}if: (>-\n(?: {6}[^\n]*\n)+|[^\n]*\n)/.exec(all[name])?.[1] ?? ""
      expect(condition, name).toContain("&& github.ref == 'refs/heads/main'")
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

describe("release.yml releases one commit, safely, and finishes a partial release", () => {
  const all = jobs(read("release.yml"))
  const VERSION = "1.0.0"
  const NAMES = ["tokens", "css", "react"]
  const tarball = (name: string, version = VERSION) => `tanksterai-${name}-${version}.tgz`
  const sha512 = (file: string) =>
    execFileSync("bash", ["-c", 'echo "sha512-$(openssl dgst -sha512 -binary "$1" | base64 -w0)"', "_", file], { encoding: "utf8" }).trim()
  const sha256 = (file: string) => execFileSync("sha256sum", [file], { encoding: "utf8" }).split(" ")[0]

  /**
   * A fake GitHub Packages (npm view, publish and pack) in $FAKE_REGISTRY: a file per published version
   * holding its integrity, and its tarball. `down` makes every call fail; `lag` makes a publish not
   * show up; `log` records each publish with its dist-tag.
   */
  const NPM = `reg="$FAKE_REGISTRY"
key() { echo "$1" | tr '/@' '__'; }
[ -f "$reg/down" ] && { echo "npm error code E500" >&2; exit 1; }
case "$1" in
  view)
    [ -f "$reg/$(key "$2")" ] && { cat "$reg/$(key "$2")"; exit 0; }
    echo "npm error code E404" >&2; exit 1 ;;
  publish)
    base=$(basename "$2"); [[ $base =~ ^tanksterai-(tokens|css|react)-(.+)\\.tgz$ ]]
    echo "publish $base $3 $4" >> "$reg/log"
    [ -f "$reg/lag" ] && exit 0
    k=$(key "@tanksterai/\${BASH_REMATCH[1]}@\${BASH_REMATCH[2]}")
    echo "sha512-$(openssl dgst -sha512 -binary "$2" | base64 -w0)" > "$reg/$k"; cp "$2" "$reg/$k.tgz" ;;
  pack)
    [[ $2 =~ ^@tanksterai/(tokens|css|react)@(.+)$ ]]
    cp "$reg/$(key "$2").tgz" "tanksterai-\${BASH_REMATCH[1]}-\${BASH_REMATCH[2]}.tgz" ;;
esac`

  /**
   * A fake gh for Releases in $FAKE_GH: `exists`, `draft` (true/false) and `assets` (names) are the
   * Release; `error` makes view fail; `drop` makes uploads go missing; `log` records every call.
   */
  const GH = `st="$FAKE_GH"
echo "gh $*" >> "$st/log"
case "$1 $2" in
  "release view")
    [ -f "$st/error" ] && { echo "HTTP 502" >&2; exit 1; }
    [ -f "$st/exists" ] || { echo "release not found" >&2; exit 1; }
    case "$*" in
      *isDraft,assets*) cat "$st/draft"; sort -u "$st/assets" 2>/dev/null || true ;;
      *"--json assets"*) sort -u "$st/assets" 2>/dev/null || true ;;
      *"--json url"*) echo "https://example.invalid/release" ;;
    esac ;;
  "release create") touch "$st/exists"; echo true > "$st/draft" ;;
  "release upload") [ -f "$st/drop" ] || for f in "\${@:7}"; do basename "$f" >> "$st/assets"; done ;;
  "release edit") case "$*" in *--draft=false*) echo false > "$st/draft" ;; esac ;;
esac`

  /** A working directory with fake npm, gh and sleep first on PATH, and their state directories. */
  function workdir() {
    const dir = mkdtempSync(path.join(tmpdir(), "release-"))
    for (const d of ["registry", "gh", "release-assets", "sbom"]) mkdirSync(path.join(dir, d))
    fake(dir, "npm", NPM)
    fake(dir, "gh", GH)
    fake(dir, "sleep", ":")
    return { dir, env: { FAKE_REGISTRY: path.join(dir, "registry"), FAKE_GH: path.join(dir, "gh") } }
  }
  /** Puts a published version on the fake registry; `tamper` stores a tarball that does not match. */
  function onRegistry(dir: string, name: string, version = VERSION, tamper = false) {
    const file = path.join(dir, "registry", `blob-${name}`)
    writeFileSync(file, `tarball of ${name} ${version}`)
    const key = `_tanksterai_${name}_${version}`
    writeFileSync(path.join(dir, "registry", key), sha512(file))
    writeFileSync(path.join(dir, "registry", `${key}.tgz`), tamper ? "something else" : `tarball of ${name} ${version}`)
  }
  /** The gates job's artifact: the three tarballs and their SHA256SUMS; returns the checksum it outputs. */
  function packed(dir: string, version = VERSION) {
    for (const name of NAMES) writeFileSync(path.join(dir, "release-assets", tarball(name, version)), `tarball of ${name} ${version}`)
    execFileSync("bash", ["-c", "sha256sum ./*.tgz | sed 's# \\./# #' > SHA256SUMS"], { cwd: path.join(dir, "release-assets") })
    return sha256(path.join(dir, "release-assets", "SHA256SUMS"))
  }
  const log = (file: string) => {
    try {
      return readFileSync(file, "utf8").trim().split("\n").filter(Boolean)
    } catch {
      return []
    }
  }

  test("the SBOM is taken in a job that can only read; the jobs that write run no third-party action", () => {
    expect(all.sbom).toMatch(/permissions:\n {6}contents: read\n(?! {6}\w)/)
    expect(all.sbom).toContain("uses: anchore/sbom-action@")
    for (const job of ["publish", "release"]) {
      const actions = [...all[job].matchAll(/uses: ([\w/-]+)@/g)].map((m) => m[1])
      expect(new Set(actions), job).toEqual(new Set(["actions/checkout", "actions/setup-node", "actions/download-artifact"]))
    }
    // Publishing and releasing are separate jobs, each with only the write it needs.
    expect(all.publish).toMatch(/permissions:\n {6}contents: read\n {6}packages: write\n(?! {6}\w)/)
    expect(all.release).toMatch(/permissions:\n {6}contents: write\n {6}packages: read\n(?! {6}\w)/)
  })

  test("every job that builds, checks or tags uses the plan's release commit, never the pushed one", () => {
    for (const job of ["gates", "sbom", "publish", "release"]) {
      const [checkout] = steps(all[job]).filter((s) => /actions\/checkout@/.test(s))
      expect(checkout, job).toContain("ref: ${{ needs.plan.outputs.sha }}")
    }
    expect(all.release).toContain("RELEASE_SHA: ${{ needs.plan.outputs.sha }}")
    expect(script(step(all.release, "Tag each package"))).not.toContain("GITHUB_SHA")
  })

  describe("the plan", () => {
    const decide = script(step(all.plan, "Decide"))
    type Setup = {
      version?: string
      pending?: boolean
      published?: string[]
      tags?: "version" | "later" | "split"
      release?: "complete" | "draft" | "no-sbom" | "error"
      down?: boolean
    }
    /** A repository whose second commit sets the version and whose third changes something else. */
    function plan(o: Setup) {
      const { dir, env } = workdir()
      const version = o.version ?? VERSION
      const commit = (message: string) => {
        git(dir, "add", "-A")
        git(dir, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", message)
        return git(dir, "rev-parse", "HEAD")
      }
      const versions = (v: string) => {
        for (const name of NAMES) {
          mkdirSync(path.join(dir, "packages", name), { recursive: true })
          writeFileSync(path.join(dir, "packages", name, "package.json"), `{\n  "name": "@tanksterai/${name}",\n  "version": "${v}"\n}\n`)
        }
      }
      git(dir, "init", "-q")
      writeFileSync(path.join(dir, ".gitignore"), ".bin/\nregistry/\ngh/\nout\nsummary\n*.err\n")
      mkdirSync(path.join(dir, ".changeset"))
      writeFileSync(path.join(dir, ".changeset/README.md"), "")
      versions("0.0.0")
      commit("start")
      versions(version)
      const versionCommit = commit("version packages")
      writeFileSync(path.join(dir, "README.md"), "later")
      if (o.pending) writeFileSync(path.join(dir, ".changeset/next.md"), "---\n---\n")
      const later = commit("later")
      for (const name of NAMES) {
        if (o.tags === "version" || (o.tags === "split" && name !== "react")) git(dir, "tag", `@tanksterai/${name}@${version}`, versionCommit)
        if (o.tags === "later" || (o.tags === "split" && name === "react")) git(dir, "tag", `@tanksterai/${name}@${version}`, later)
      }
      writeFileSync(path.join(dir, "README.md"), "pushed")
      const pushed = commit("pushed")
      for (const name of o.published ?? []) onRegistry(dir, name, version)
      if (o.down) writeFileSync(path.join(dir, "registry", "down"), "")
      const gh = path.join(dir, "gh")
      if (o.release === "error") writeFileSync(path.join(gh, "error"), "")
      else if (o.release) {
        writeFileSync(path.join(gh, "exists"), "")
        writeFileSync(path.join(gh, "draft"), o.release === "draft" ? "true\n" : "false\n")
        const assets = ["SHA256SUMS", ...NAMES.map((n) => tarball(n, version)), `tankster-ui-${version}.spdx.json`]
        writeFileSync(path.join(gh, "assets"), assets.filter((a) => o.release !== "no-sbom" || !a.endsWith(".spdx.json")).join("\n") + "\n")
      }
      const out = path.join(dir, "out")
      const r = run(decide, dir, { ...env, GITHUB_SHA: pushed, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: out, GITHUB_STEP_SUMMARY: path.join(dir, "summary") })
      if (r.code !== 0) return { mode: `exit ${r.code}`, sha: "", versionCommit, later, out: r.out }
      const text = readFileSync(out, "utf8")
      return { mode: /mode=(\w+)/.exec(text)![1], sha: /sha=(\w+)/.exec(text)![1], versionCommit, later, out: r.out }
    }
    const ALL = NAMES

    test("publishes the commit that set the version, not the pushed one, until all three are on the registry", () => {
      const none = plan({})
      expect(none.mode).toBe("publish")
      expect(none.sha).toBe(none.versionCommit)
      expect(plan({ published: ["tokens"] }).mode).toBe("publish")
    })

    test("finishes the release when all three are published but the tags or a complete Release are missing", () => {
      const untagged = plan({ published: ALL })
      expect(untagged.mode).toBe("finish")
      expect(untagged.sha).toBe(untagged.versionCommit)
      expect(plan({ published: ALL, tags: "version" }).mode).toBe("finish")
      expect(plan({ published: ALL, tags: "version", release: "draft" }).mode).toBe("finish")
      expect(plan({ published: ALL, tags: "version", release: "no-sbom" }).mode).toBe("finish")
    })

    test("counts the version as released only with three tags and a published Release holding every asset", () => {
      expect(plan({ published: ALL, tags: "version", release: "complete" }).mode).toBe("none")
    })

    test("once tagged, the release commit is the tagged commit", () => {
      const tagged = plan({ published: ALL, tags: "later" })
      expect(tagged.sha).toBe(tagged.later)
      const split = plan({ published: ALL, tags: "split" })
      expect(split.mode).toBe("exit 1")
      expect(split.out).toContain("point at different commits")
    })

    test("versions with pending changesets, does nothing at 0.0.0, and fails when GitHub cannot be asked", () => {
      expect(plan({ pending: true, published: ALL, tags: "version", release: "complete" }).mode).toBe("version")
      expect(plan({ version: "0.0.0" }).mode).toBe("none")
      expect(plan({ down: true }).mode).toBe("exit 1")
      expect(plan({ published: ALL, tags: "version", release: "error" }).mode).toBe("exit 1")
    })
  })

  describe("publish", () => {
    const verify = script(step(all.publish, "The tarballs are the ones the gates job packed"))
    const publish = script(step(all.publish, "Publish to GitHub Packages"))

    test("trusts the artifact only when its SHA256SUMS is the one the gates job output, listing exactly the three tarballs", () => {
      const { dir, env } = workdir()
      const sums = packed(dir)
      expect(run(verify, dir, { ...env, VERSION, SUMS_SHA256: sums }).code).toBe(0)
      expect(run(verify, dir, { ...env, VERSION, SUMS_SHA256: "0".repeat(64) }).code).not.toBe(0)
      expect(run(verify, dir, { ...env, VERSION, SUMS_SHA256: "" }).code).not.toBe(0)
      // A SHA256SUMS that lists anything but the three tarballs is refused, whatever vouches for it.
      writeFileSync(path.join(dir, "release-assets", "extra.tgz"), "extra")
      execFileSync("bash", ["-c", "sha256sum ./*.tgz | sed 's# \\./# #' > SHA256SUMS"], { cwd: path.join(dir, "release-assets") })
      const withExtra = sha256(path.join(dir, "release-assets", "SHA256SUMS"))
      const extra = run(verify, dir, { ...env, VERSION, SUMS_SHA256: withExtra })
      expect(extra.code).toBe(1)
      expect(extra.out).toContain("does not list exactly the three tarballs")
      execFileSync("rm", [path.join(dir, "release-assets", "extra.tgz")])
      // Another job rewrites the artifact consistently: SHA256SUMS still matches its files, not the output.
      writeFileSync(path.join(dir, "release-assets", tarball("css")), "swapped")
      execFileSync("bash", ["-c", "sha256sum ./*.tgz | sed 's# \\./# #' > SHA256SUMS"], { cwd: path.join(dir, "release-assets") })
      expect(run(verify, dir, { ...env, VERSION, SUMS_SHA256: sums }).code).not.toBe(0)
    })

    test("publishes all three, under latest, when none is on the registry", () => {
      const { dir, env } = workdir()
      packed(dir)
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code, r.out).toBe(0)
      expect(log(path.join(dir, "registry/log"))).toEqual(NAMES.map((n) => `publish ${tarball(n)} --tag latest`))
    })

    test("publishes a pre-release under next", () => {
      const { dir, env } = workdir()
      packed(dir, "1.1.0-next.0")
      const r = run(publish, dir, { ...env, VERSION: "1.1.0-next.0" })
      expect(r.code, r.out).toBe(0)
      expect(log(path.join(dir, "registry/log"))).toEqual(NAMES.map((n) => `publish ${tarball(n, "1.1.0-next.0")} --tag next`))
    })

    test("after a partial publish, publishes only what is missing", () => {
      const { dir, env } = workdir()
      packed(dir)
      onRegistry(dir, "tokens")
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code, r.out).toBe(0)
      expect(r.out).toContain(`@tanksterai/tokens@${VERSION} is already published from exactly this tarball`)
      expect(log(path.join(dir, "registry/log"))).toEqual([`publish ${tarball("css")} --tag latest`, `publish ${tarball("react")} --tag latest`])
    })

    test("publishes nothing when one version is already there with a different integrity", () => {
      const { dir, env } = workdir()
      packed(dir)
      writeFileSync(path.join(dir, "registry", `_tanksterai_react_${VERSION}`), "sha512-something-else")
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code).toBe(1)
      expect(r.out).toContain("Re-run the failed jobs of the run that published it")
      expect(log(path.join(dir, "registry/log"))).toEqual([])
    })

    test("publishes nothing when the registry cannot be asked", () => {
      const { dir, env } = workdir()
      packed(dir)
      writeFileSync(path.join(dir, "registry", "down"), "")
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code).toBe(1)
      expect(r.out).toContain("Could not ask GitHub Packages")
      expect(log(path.join(dir, "registry/log"))).toEqual([])
    })

    test("fails when a published version never shows up on the registry", () => {
      const { dir, env } = workdir()
      packed(dir)
      writeFileSync(path.join(dir, "registry", "lag"), "")
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code).toBe(1)
      expect(r.out).toContain(`@tanksterai/tokens@${VERSION}: the registry has ''`)
    })
  })

  describe("release", () => {
    const fetch = script(step(all.release, "The published tarballs, from the registry"))
    const tagging = script(step(all.release, "Tag each package"))
    const releasing = script(step(all.release, "GitHub Release with the changelog, SBOM and checksums"))

    test("takes the tarballs from the registry, checks each, and in publish mode checks they are the tested ones", () => {
      const { dir, env } = workdir()
      const tested = packed(dir)
      for (const name of NAMES) onRegistry(dir, name)
      rmTarballs(dir)
      const r = run(fetch, dir, { ...env, VERSION, MODE: "publish", SUMS_SHA256: tested })
      expect(r.code, r.out).toBe(0)
      expect(sha256(path.join(dir, "release-assets", "SHA256SUMS"))).toBe(tested)
      const integrity = JSON.parse(readFileSync(path.join(dir, "release-assets/integrity.json"), "utf8"))
      expect(integrity[`@tanksterai/css@${VERSION}`]).toMatch(/^sha512-/)
      expect(run(fetch, dir, { ...env, VERSION, MODE: "publish", SUMS_SHA256: "0".repeat(64) }).code).toBe(1)
      // In finish mode there is no gates job to compare with.
      expect(run(fetch, dir, { ...env, VERSION, MODE: "finish", SUMS_SHA256: "" }).code).toBe(0)
    })

    test("fails when a downloaded tarball does not match the registry's integrity", () => {
      const { dir, env } = workdir()
      for (const name of NAMES) onRegistry(dir, name, VERSION, name === "react")
      const r = run(fetch, dir, { ...env, VERSION, MODE: "finish", SUMS_SHA256: "" })
      expect(r.code).toBe(1)
      expect(r.out).toContain("does not match the registry's integrity")
    })

    /** A clone with two commits, its origin a local bare repository. */
    function repo() {
      const { dir, env } = workdir()
      git(dir, "init", "-q", "--bare", "origin.git")
      git(dir, "clone", "-q", path.join(dir, "origin.git"), "work")
      const work = path.join(dir, "work")
      for (const m of ["version packages", "later"]) git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", m)
      git(work, "push", "-q", "origin", "HEAD")
      for (const f of ["npm", "gh", "sleep"]) {
        mkdirSync(path.join(work, ".bin"), { recursive: true })
        writeFileSync(path.join(work, ".bin", f), readFileSync(path.join(dir, ".bin", f)))
        chmodSync(path.join(work, ".bin", f), 0o755)
      }
      return { work, env, versionCommit: git(work, "rev-parse", "HEAD~1"), later: git(work, "rev-parse", "HEAD") }
    }
    const remoteTags = (work: string) => git(work, "ls-remote", "--tags", "origin")

    test("tags the release commit, pushing the missing tags in one atomic push; a repeat is a no-op", () => {
      const { work, env, versionCommit } = repo()
      expect(tagging).toContain('git push --atomic origin "${push[@]}"')
      const first = run(tagging, work, { ...env, VERSION, RELEASE_SHA: versionCommit })
      expect(first.code, first.out).toBe(0)
      for (const name of NAMES) expect(remoteTags(work)).toContain(`refs/tags/@tanksterai/${name}@${VERSION}^{}`)
      expect(git(work, "rev-parse", `@tanksterai/css@${VERSION}^{commit}`)).toBe(versionCommit)
      const before = remoteTags(work)
      const again = run(tagging, work, { ...env, VERSION, RELEASE_SHA: versionCommit })
      expect(again.code, again.out).toBe(0)
      expect(again.out).toContain("already exists on the release commit")
      expect(remoteTags(work)).toBe(before)
    })

    test("refuses when a tag already points at another commit", () => {
      const { work, env, versionCommit, later } = repo()
      expect(run(tagging, work, { ...env, VERSION, RELEASE_SHA: versionCommit }).code).toBe(0)
      const r = run(tagging, work, { ...env, VERSION, RELEASE_SHA: later })
      expect(r.code).toBe(1)
      expect(r.out).toContain(`already exists on ${versionCommit}`)
    })

    /** The release job's files at the Release step: the tarballs, SHA256SUMS, integrity.json and the SBOM. */
    function ready(version = VERSION) {
      const w = workdir()
      packed(w.dir, version)
      writeFileSync(path.join(w.dir, "release-assets/integrity.json"), "{}")
      const sbom = path.join(w.dir, "sbom", `tankster-ui-${version}.spdx.json`)
      writeFileSync(sbom, "{}")
      symlinkSync(path.resolve(import.meta.dirname, "../scripts"), path.join(w.dir, "scripts"))
      return { ...w, env: { ...w.env, VERSION: version, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: path.join(w.dir, "out"), SBOM_SHA256: sha256(sbom) } }
    }
    const calls = (dir: string) => log(path.join(dir, "gh/log"))
    const state = (dir: string, file: string) => readFileSync(path.join(dir, "gh", file), "utf8").trim()

    test("creates a draft, uploads exactly the allowed assets, checks them, then publishes the Release", () => {
      const { dir, env } = ready()
      const r = run(releasing, dir, env)
      expect(r.code, r.out).toBe(0)
      const c = calls(dir)
      const create = c.find((l) => l.startsWith("gh release create"))!
      expect(create).toContain("--verify-tag --draft --prerelease=false")
      const upload = c.find((l) => l.startsWith("gh release upload"))!
      const files = upload.split(" --clobber ")[1].split(" ").sort()
      expect(files).toEqual(["release-assets/SHA256SUMS", `sbom/tankster-ui-${VERSION}.spdx.json`, ...NAMES.map((n) => `release-assets/${tarball(n)}`)].sort())
      expect(c.findIndex((l) => l.includes("--draft=false"))).toBeGreaterThan(c.indexOf(upload))
      expect(state(dir, "draft")).toBe("false")
    })

    test("marks a pre-release as one", () => {
      const { dir, env } = ready("1.1.0-next.0")
      expect(run(releasing, dir, env).code).toBe(0)
      const c = calls(dir)
      expect(c.find((l) => l.startsWith("gh release create"))).toContain("--prerelease=true")
      expect(c.find((l) => l.startsWith("gh release edit"))).toContain("--draft=false --prerelease=true")
    })

    test("completes an existing draft with missing assets instead of skipping it", () => {
      const { dir, env } = ready()
      writeFileSync(path.join(dir, "gh/exists"), "")
      writeFileSync(path.join(dir, "gh/draft"), "true\n")
      writeFileSync(path.join(dir, "gh/assets"), "SHA256SUMS\n")
      const r = run(releasing, dir, env)
      expect(r.code, r.out).toBe(0)
      expect(calls(dir).some((l) => l.startsWith("gh release create"))).toBe(false)
      expect(state(dir, "draft")).toBe("false")
      expect(state(dir, "assets").split("\n")).toContain(tarball("react"))
    })

    test("leaves the Release a draft when an upload is missing afterwards", () => {
      const { dir, env } = ready()
      writeFileSync(path.join(dir, "gh/drop"), "")
      const r = run(releasing, dir, env)
      expect(r.code).toBe(1)
      expect(r.out).toContain("it stays a draft")
      expect(state(dir, "draft")).toBe("true")
    })

    test("uploads nothing when the SBOM or a tarball is not the one that was checked", () => {
      const sbom = ready()
      const r1 = run(releasing, sbom.dir, { ...sbom.env, SBOM_SHA256: "0".repeat(64) })
      expect(r1.code).not.toBe(0)
      expect(calls(sbom.dir)).toEqual([])
      const tgz = ready()
      writeFileSync(path.join(tgz.dir, "release-assets", tarball("css")), "tampered")
      expect(run(releasing, tgz.dir, tgz.env).code).not.toBe(0)
      expect(calls(tgz.dir)).toEqual([])
    })
  })

  /** Removes the gates' tarballs, so the release job's step has to download them. */
  function rmTarballs(dir: string) {
    for (const name of NAMES) execFileSync("rm", ["-f", path.join(dir, "release-assets", tarball(name))])
    execFileSync("rm", ["-f", path.join(dir, "release-assets", "SHA256SUMS")])
  }
})
