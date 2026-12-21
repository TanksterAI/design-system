// The workflows' safety rules, checked on the files themselves and, for the branch guards and the
// publish steps, by running their scripts: release runs only on main; the commit-back workflows
// (lockfiles, update-baselines) refuse main and the Version packages branch; the jobs that run
// dependency code or third-party actions can only read; the baseline review gate stands behind ci-gate,
// and only because it does may bots run update-baselines; publishing is safe to re-run after a partial
// release; every job runs bash; and every action and reusable workflow is pinned to a commit.
import { execFileSync } from "node:child_process"
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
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
    for (const name of ["version", "version-pr", "gates", "gates-status", "sbom", "record", "publish", "release"]) {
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

test.each(["screenshots", "commit"])("update-baselines (%s) refuses a branch whose CI has no review gate, before writing anything", (job) => {
  const all = steps(jobs(read("update-baselines.yml"))[job])
  const at = all.findIndex((s) => s.includes("name: Refuse a branch without the review gate\n"))
  expect(all[at - 1]).toContain("actions/checkout@")
  const guard = script(all[at])
  const dir = mkdtempSync(path.join(tmpdir(), "gate-"))
  mkdirSync(path.join(dir, ".github/workflows"), { recursive: true })
  mkdirSync(path.join(dir, "scripts"))
  writeFileSync(path.join(dir, ".github/workflows/ci.yml"), "name: ci\n")
  expect(run(guard, dir, {}).code).toBe(1)
  writeFileSync(path.join(dir, ".github/workflows/ci.yml"), read("ci.yml"))
  expect(run(guard, dir, {}).code).toBe(1)
  writeFileSync(path.join(dir, "scripts/baseline-gate.mjs"), "")
  expect(run(guard, dir, {}).code).toBe(0)
})

test("update-baselines rewrites only what is missing, and removes the pictures of deleted stories", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "baselines-"))
  const shots = path.join(dir, "test/browser/__screenshots__/visual.browser.test.tsx")
  mkdirSync(shots, { recursive: true })
  writeFileSync(path.join(shots, "kept.png"), "committed")
  writeFileSync(path.join(shots, "deleted-story.png"), "committed")
  // As Vitest 5 does with --update: a picture that is there and within tolerance is left alone.
  fake(
    dir,
    "npx",
    `[ "$*" = "vitest run --project=visual-* --update" ]
d=test/browser/__screenshots__/visual.browser.test.tsx
mkdir -p "$d"
for p in kept new-story; do [ -f "$d/$p.png" ] || echo fresh > "$d/$p.png"; done`,
  )
  const refresh = script(step(jobs(read("update-baselines.yml")).screenshots, "Refresh the baselines"))
  expect(refresh).not.toContain("rm -rf")
  const r = run(refresh, dir, {})
  expect(r.code, r.out).toBe(0)
  expect(readdirSync(shots).sort()).toEqual(["kept.png", "new-story.png"])
  expect(readFileSync(path.join(shots, "kept.png"), "utf8")).toBe("committed")
})

describe("baselines: anyone on this repository may refresh them, and CI asks for a review", () => {
  const ci = jobs(read("ci.yml"))
  const update = jobs(read("update-baselines.yml"))

  test("ci-gate, the required check, needs every job of ci.yml, the baseline review among them", () => {
    const needs = /\n {4}needs: \[([^\]]+)\]/.exec(ci["ci-gate"])![1].split(", ")
    expect(needs.sort()).toEqual(Object.keys(ci).filter((j) => j !== "ci-gate").sort())
    expect(needs).toContain("baseline-review")
    expect(ci["ci-gate"]).toContain("contains(needs.*.result, 'failure') || contains(needs.*.result, 'cancelled')")
  })

  test("the review job runs on every event, never skipped or forgiven, with the full history", () => {
    const job = ci["baseline-review"]
    expect(job).not.toMatch(/\n\s+if:|continue-on-error/)
    expect(job).toMatch(/\n {10}fetch-depth: 0\n/)
    const gate = step(job, "Every changed screenshot is named in a review record")
    expect(gate).toContain("run: node scripts/baseline-gate.mjs")
    for (const env of ["BASE_REF: ${{ github.base_ref }}", "BEFORE: ${{ github.event.before }}", "DEFAULT_BRANCH: ${{ github.event.repository.default_branch }}"]) {
      expect(gate).toContain(env)
    }
  })

  test("update-baselines runs for bots too, and still never for a fork's pull request or another label", () => {
    expect(read("update-baselines.yml")).not.toMatch(/sender\.type|unlabel-bot/)
    expect(Object.keys(update)).toEqual(["screenshots", "commit"])
    const condition = /\n {4}if: >-\n((?: {6}[^\n]*\n)+)/.exec(update.screenshots)![1].replace(/\s+/g, " ").trim()
    expect(condition).toBe(
      "github.event_name == 'workflow_dispatch' || (github.event.label.name == 'update-baselines' && github.event.pull_request.head.repo.full_name == github.repository)",
    )
    expect(update.commit).toContain("needs: screenshots")
    expect(update.commit).not.toMatch(/\n {4}if:/)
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

// These tests run release.yml's own bash steps against fakes of git, gh, npm and the registry, so
// each starts many short processes. How long that takes depends on the runner, not on what is
// tested: on GitHub-hosted runners the slowest takes about 9 s, on the owner's Mac (amd64 through
// Rosetta) several times that. So the whole block has one generous limit, RELEASE_TEST_TIMEOUT;
// what each test asserts is unchanged.
const RELEASE_TEST_TIMEOUT = 120_000

describe("release.yml releases one commit, safely, and finishes a partial release", { timeout: RELEASE_TEST_TIMEOUT }, () => {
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
   * show up; `log` records each publish with its dist-tag. Like npm, publish reads a path of exactly two
   * parts ("release-assets/x.tgz") as a GitHub repository (owner/repo) and fails; ./ makes it a file.
   */
  const NPM = `reg="$FAKE_REGISTRY"
key() { echo "$1" | tr '/@' '__'; }
[ -f "$reg/down" ] && { echo "npm error code E500" >&2; exit 1; }
case "$1" in
  view)
    [ -f "$reg/$(key "$2")" ] && { cat "$reg/$(key "$2")"; exit 0; }
    echo "npm error code E404" >&2; exit 1 ;;
  publish)
    # As hosted-git-info's GitHub shorthand: one slash, not first, no leading . or @, no colon.
    if [[ $2 == */* && $2 != */*/* && $2 != [/.@]* && $2 != *:* ]]; then
      echo "npm error command git --no-replace-objects ls-remote ssh://git@github.com/$2.git" >&2; exit 128
    fi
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
   * A fake gh in $FAKE_GH. Releases: `exists`, `draft` (true/false), `assets` (names) and `recorded`
   * (the uploaded SHA256SUMS) are the Release; `error` makes view fail; `drop` makes uploads go missing.
   * Commit statuses: `gates-<sha>`, or else `gates`, is what the plan's query prints for a commit (state
   * and description); `status-error` makes reading them fail; `statuses` records each one set. `log`
   * records every call. With $FAKE_ORIGIN (a bare repository) it is as strict as GitHub: --verify-tag
   * needs the tag there, and --target on a commit whose workflow files are not main's is refused.
   */
  const GH = `st="$FAKE_GH"
echo "gh $*" >> "$st/log"
if [ "$1 $2" = "release create" ] && [ -n "\${FAKE_ORIGIN:-}" ]; then
  case " $* " in *" --verify-tag "*) git --git-dir "$FAKE_ORIGIN" rev-parse -q --verify "refs/tags/$3" >/dev/null || { echo "tag $3 doesn't exist" >&2; exit 1; } ;; esac
  target=""; prev=""; for a in "$@"; do [ "$prev" = --target ] && target="$a"; prev="$a"; done
  if [ -n "$target" ] && ! git --git-dir "$FAKE_ORIGIN" diff --quiet "$target" refs/heads/main -- .github/workflows; then
    echo "HTTP 403: Resource not accessible by integration" >&2; exit 1
  fi
fi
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
  "release upload")
    [ -f "$st/drop" ] && exit 0
    shift 3
    while [ $# -gt 0 ]; do
      case "$1" in
        --repo) shift ;;
        --clobber) ;;
        *) basename "$1" >> "$st/assets"; [ "$(basename "$1")" = SHA256SUMS ] && cp "$1" "$st/recorded" ;;
      esac
      shift
    done ;;
  "release download")
    [ -f "$st/recorded" ] || { echo "no assets match the file pattern" >&2; exit 1; }
    out=""; while [ $# -gt 0 ]; do [ "$1" = --output ] && out="$2"; shift; done
    cp "$st/recorded" "$out" ;;
  "release edit") case "$*" in *--draft=false*) echo false > "$st/draft" ;; esac ;;
  api*)
    case "$*" in
      *"/statuses/"*) echo "$*" >> "$st/statuses" ;;
      *"/statuses "*)
        [ -f "$st/status-error" ] && { echo "HTTP 502" >&2; exit 1; }
        [[ $* =~ commits/([0-9a-f]+)/statuses ]] && [ -f "$st/gates-\${BASH_REMATCH[1]}" ] && { cat "$st/gates-\${BASH_REMATCH[1]}"; exit 0; }
        cat "$st/gates" 2>/dev/null || echo "" ;;
    esac ;;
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
  /** What the plan's status query prints for a commit whose release/gates is `state` for `version`. */
  const gatesStatus = (state: "failure" | "success", version = VERSION) =>
    `${state} The release gates of ${version} ${state === "failure" ? "failed: this commit is not released (see the README)." : "passed."}\n`
  /**
   * Makes a bare repository as strict as GitHub is with the workflow's token: a new ref on a commit
   * whose workflow files differ from main's is refused, with GitHub's message.
   */
  function strict(bare: string) {
    const hook = path.join(bare, "hooks", "pre-receive")
    writeFileSync(
      hook,
      [
        "#!/usr/bin/env bash",
        "zero=0000000000000000000000000000000000000000",
        "while read -r old new ref; do",
        '  [ "$old" = "$zero" ] && [ "$new" != "$zero" ] || continue',
        "  git rev-parse -q --verify refs/heads/main >/dev/null || continue",
        '  if ! git diff --quiet "$new" refs/heads/main -- .github/workflows; then',
        '    f=$(git diff --name-only "$new" refs/heads/main -- .github/workflows | head -n 1)',
        '    echo "refusing to allow a GitHub App to create or update workflow \\`$f\\` without \\`workflows\\` permission" >&2',
        "    exit 1",
        "  fi",
        "done",
        "",
      ].join("\n"),
    )
    chmodSync(hook, 0o755)
  }

  test("the SBOM is taken in a job that can only read; the jobs that write run no third-party action", () => {
    expect(all.sbom).toMatch(/permissions:\n {6}contents: read\n(?! {6}\w)/)
    expect(all.sbom).toContain("uses: anchore/sbom-action@")
    for (const job of ["publish", "release"]) {
      const actions = [...all[job].matchAll(/uses: ([\w/-]+)@/g)].map((m) => m[1])
      expect(new Set(actions), job).toEqual(new Set(["actions/checkout", "actions/setup-node", "actions/download-artifact"]))
    }
    expect([...all.record.matchAll(/uses: ([\w/-]+)@/g)].map((m) => m[1])).toEqual(["actions/checkout", "actions/download-artifact"])
    expect(all["gates-status"]).not.toMatch(/\n\s+- uses:/)
    expect(all["gates-status"]).toMatch(/permissions:\n {6}statuses: write\n(?! {6}\w)/)
    expect(all.record).toMatch(/permissions:\n {6}contents: write\n(?! {6}\w)/)
    // Publishing and releasing are separate jobs, each with only the write it needs.
    expect(all.publish).toMatch(/permissions:\n {6}contents: read\n {6}packages: write\n(?! {6}\w)/)
    expect(all.release).toMatch(/permissions:\n {6}contents: write\n {6}packages: read\n(?! {6}\w)/)
  })

  test("every job that builds, checks or tags uses the plan's release commit", () => {
    for (const job of ["gates", "sbom", "record", "publish", "release"]) {
      const [checkout] = steps(all[job]).filter((s) => /actions\/checkout@/.test(s))
      expect(checkout, job).toContain("ref: ${{ needs.plan.outputs.sha }}")
    }
    for (const job of ["record", "release"]) {
      expect(all[job], job).toContain("RELEASE_SHA: ${{ needs.plan.outputs.sha }}")
      expect(script(step(all[job], "Tag each package")), job).not.toContain("GITHUB_SHA")
    }
  })

  test("the tags are pushed before anything is published, by the same step the release job runs", () => {
    const names = steps(all.record).map((s) => /name: ([^\n]+)\n/.exec(s)?.[1])
    expect(names.indexOf("Tag each package")).toBeGreaterThanOrEqual(0)
    expect(names.indexOf("Tag each package")).toBeLessThan(names.indexOf("Record the tested SHA256SUMS"))
    // Only when everything publish needs has passed.
    expect(all.record).toMatch(/needs: \[plan, gates, sbom\]/)
    expect(all.publish).toMatch(/needs: \[plan, gates, sbom, record\]/)
    expect(script(step(all.record, "Tag each package"))).toBe(script(step(all.release, "Tag each package")))
    // A Release that targets a commit is refused like a tag on it would be: the draft goes on the tag.
    expect(all.release + all.record).not.toContain("--target")
  })

  describe("the plan", () => {
    const decide = script(step(all.plan, "Decide"))
    type Setup = {
      version?: string
      pending?: boolean
      published?: string[]
      tags?: "version" | "later" | "split" | "side" | "start" | "partial"
      release?: "complete" | "draft" | "no-sbom" | "error"
      down?: boolean
      workflowChange?: boolean
      gates?: "failure" | "success"
      gatesVersion?: string
      statusAt?: Partial<Record<"start" | "version" | "later" | "pushed", "failure" | "success">>
      statusError?: boolean
      retry?: boolean
    }
    /**
     * A repository whose second commit sets the version, whose third ("later") changes something else
     * (with `workflowChange`, a workflow file), and whose last commit is the pushed one.
     */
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
      git(dir, "init", "-q", "-b", "main")
      writeFileSync(path.join(dir, ".gitignore"), ".bin/\nregistry/\ngh/\nout\nsummary\n*.err\n")
      mkdirSync(path.join(dir, ".changeset"))
      writeFileSync(path.join(dir, ".changeset/README.md"), "")
      mkdirSync(path.join(dir, ".github/workflows"), { recursive: true })
      writeFileSync(path.join(dir, ".github/workflows/ci.yml"), "name: ci\n")
      versions("0.0.0")
      const start = commit("start")
      versions(version)
      const versionCommit = commit("version packages")
      writeFileSync(path.join(dir, "README.md"), "later")
      if (o.workflowChange) writeFileSync(path.join(dir, ".github/workflows/ci.yml"), "name: ci\n# changed\n")
      if (o.pending) writeFileSync(path.join(dir, ".changeset/next.md"), "---\n---\n")
      const later = commit("later")
      // A commit on a branch that never reached main, carrying the version.
      git(dir, "checkout", "-q", "-b", "unreviewed")
      writeFileSync(path.join(dir, "README.md"), "unreviewed")
      const side = commit("unreviewed")
      git(dir, "checkout", "-q", "main")
      const at = { version: versionCommit, later, side, start } as Record<string, string>
      for (const name of NAMES) {
        if (o.tags === "split") git(dir, "tag", `@tanksterai/${name}@${version}`, name === "react" ? later : versionCommit)
        else if (o.tags === "partial") {
          if (name === "tokens") git(dir, "tag", `@tanksterai/${name}@${version}`, versionCommit)
        } else if (o.tags) git(dir, "tag", `@tanksterai/${name}@${version}`, at[o.tags])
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
        // A complete Release holds SHA256SUMS and the SBOM; the tarballs stay off it (the Release is public).
        const assets = ["SHA256SUMS", `tankster-ui-${version}.spdx.json`]
        writeFileSync(path.join(gh, "assets"), assets.filter((a) => o.release !== "no-sbom" || !a.endsWith(".spdx.json")).join("\n") + "\n")
      }
      if (o.gates) writeFileSync(path.join(gh, "gates"), gatesStatus(o.gates, o.gatesVersion ?? version))
      const commits = { start, version: versionCommit, later, pushed }
      for (const [at, state] of Object.entries(o.statusAt ?? {})) writeFileSync(path.join(gh, `gates-${commits[at as keyof typeof commits]}`), gatesStatus(state, version))
      if (o.statusError) writeFileSync(path.join(gh, "status-error"), "")
      const out = path.join(dir, "out")
      const r = run(decide, dir, {
        ...env,
        GITHUB_SHA: pushed,
        GITHUB_REPOSITORY: "o/r",
        GITHUB_OUTPUT: out,
        GITHUB_STEP_SUMMARY: path.join(dir, "summary"),
        RETRY_GATES: o.retry ? "true" : "",
      })
      if (r.code !== 0) return { mode: `exit ${r.code}`, sha: "", versionCommit, later, pushed, out: r.out }
      const text = readFileSync(out, "utf8")
      const field = (name: string) => new RegExp(`${name}=(\\w+)`).exec(text)![1]
      return { mode: field("mode"), sha: field("sha"), versionCommit, later, pushed, out: r.out }
    }
    const ALL = NAMES

    test("publishes an untagged version from the pushed commit, whose workflow files are main's", () => {
      const none = plan({ workflowChange: true })
      expect(none.mode, none.out).toBe("publish")
      expect(none.sha).toBe(none.pushed)
      // Partly published: the tags went on first, so the tagged commit is finished.
      const partly = plan({ published: ["tokens"], tags: "version", workflowChange: true })
      expect(partly.mode).toBe("publish")
      expect(partly.sha).toBe(partly.versionCommit)
      // Tagged but nothing published (1.0.0: the publish step failed): the fixed workflow on main
      // publishes the tagged commit.
      const tagged = plan({ published: [], tags: "version", release: "draft", workflowChange: true })
      expect(tagged.mode, tagged.out).toBe("publish")
      expect(tagged.sha).toBe(tagged.versionCommit)
    })

    test("finishes the release when all three are published but some tags or a complete Release are missing", () => {
      expect(plan({ published: ALL, tags: "partial" }).mode).toBe("finish")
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

    test("refuses a release commit that is not on main, or that does not carry the version", () => {
      const side = plan({ published: ALL, tags: "side" })
      expect(side.mode).toBe("exit 1")
      expect(side.out).toContain("is not on main")
      const start = plan({ published: ALL, tags: "start" })
      expect(start.mode).toBe("exit 1")
      expect(start.out).toContain("has @tanksterai/tokens 0.0.0, not 1.0.0")
    })

    test("refuses to leave tags incomplete on a commit whose workflow files are not main's (GitHub would refuse them)", () => {
      const partial = plan({ published: ALL, tags: "partial", workflowChange: true })
      expect(partial.mode).toBe("exit 1")
      expect(partial.out).toContain("other workflow files than main")
      // Same workflow files: the missing tags can be pushed.
      expect(plan({ published: ALL, tags: "partial" }).mode).toBe("finish")
      // All three tags there: nothing to push, so other workflow files do not matter.
      const tagged = plan({ published: ALL, tags: "version", workflowChange: true })
      expect(tagged.mode).toBe("finish")
      expect(tagged.sha).toBe(tagged.versionCommit)
    })

    test("never tags another commit for a version that is published but has no tag at all", () => {
      for (const published of [ALL, ["tokens"]]) {
        const untagged = plan({ published })
        expect(untagged.mode).toBe("exit 1")
        expect(untagged.out).toContain("no tag of 1.0.0 exists. Restore the tags on the commit that built them")
      }
    })

    test("after a gates failure of this version, later pushes are blocked (no gates, no notification) until retry-gates", () => {
      const blocked = plan({ gates: "failure" })
      expect(blocked.mode).toBe("blocked")
      expect(blocked.out).toContain("failed in an earlier run")
      expect(blocked.out).toContain("retry-gates")
      // A failed earlier push of the version blocks this one, even past pushes that were themselves
      // blocked (they carry no status), back to the commit that set the version.
      expect(plan({ statusAt: { later: "failure" } }).mode).toBe("blocked")
      expect(plan({ statusAt: { version: "failure" } }).mode).toBe("blocked")
      // The newest result counts: a pass after a failure releases.
      expect(plan({ statusAt: { version: "failure", later: "success" } }).mode).toBe("publish")
      // Not before the version was set, and not another version's.
      expect(plan({ statusAt: { start: "failure" } }).mode).toBe("publish")
      expect(plan({ gates: "failure", gatesVersion: "0.9.0" }).mode).toBe("publish")
      // A tagged release commit that failed is blocked too.
      expect(plan({ published: ["tokens"], tags: "version", statusAt: { version: "failure" } }).mode).toBe("blocked")
      // retry-gates runs them; finish mode needs no gates; an unreadable status fails.
      expect(plan({ gates: "failure", retry: true }).mode).toBe("publish")
      expect(plan({ gates: "success" }).mode).toBe("publish")
      expect(plan({ gates: "failure", published: ALL, tags: "version" }).mode).toBe("finish")
      expect(plan({ statusError: true }).mode).toBe("exit 1")
      const notify = /\n {4}if: ([^\n]*)\n/.exec(all.notify)![1]
      expect(notify).not.toContain("blocked")
    }, RELEASE_TEST_TIMEOUT)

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

    test("passes npm each tarball as a file path, which a bare release-assets/... is not", () => {
      const { dir, env } = workdir()
      packed(dir)
      // The fake refuses what npm refuses (it ran git ls-remote on GitHub for release 1.0.0).
      const bare = run(`npm publish release-assets/${tarball("tokens")} --tag latest`, dir, env)
      expect(bare.code).toBe(128)
      expect(bare.out).toContain("ls-remote")
      expect(publish).toMatch(/file="\.\/release-assets\//)
      const r = run(publish, dir, { ...env, VERSION })
      expect(r.code, r.out).toBe(0)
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

  describe("record", () => {
    const record = script(step(all.record, "Record the tested SHA256SUMS"))
    const env = (base: Record<string, string>, sums: string) => ({
      ...base,
      VERSION,
      RELEASE_SHA: "a".repeat(40),
      GITHUB_REPOSITORY: "o/r",
      RUN_URL: "https://example.invalid/run",
      SUMS_SHA256: sums,
    })

    test("records the tested SHA256SUMS on a new draft Release on the release commit's tag, before anything is published", () => {
      const { dir, env: base } = workdir()
      const sums = packed(dir)
      const r = run(record, dir, env(base, sums))
      expect(r.code, r.out).toBe(0)
      const create = log(path.join(dir, "gh/log")).find((l) => l.startsWith("gh release create"))!
      expect(create).toContain(`@tanksterai/css@${VERSION} --repo o/r --draft --verify-tag`)
      expect(readFileSync(path.join(dir, "gh/recorded"))).toEqual(readFileSync(path.join(dir, "release-assets/SHA256SUMS")))
    })

    test("accepts the same checksums already recorded, and refuses different ones", () => {
      const { dir, env: base } = workdir()
      const sums = packed(dir)
      writeFileSync(path.join(dir, "gh/exists"), "")
      writeFileSync(path.join(dir, "gh/draft"), "true\n")
      writeFileSync(path.join(dir, "gh/recorded"), readFileSync(path.join(dir, "release-assets/SHA256SUMS")))
      const same = run(record, dir, env(base, sums))
      expect(same.code, same.out).toBe(0)
      expect(log(path.join(dir, "gh/log")).some((l) => l.startsWith("gh release upload"))).toBe(false)
      writeFileSync(path.join(dir, "gh/recorded"), "0000  tanksterai-css-1.0.0.tgz\n")
      const other = run(record, dir, env(base, sums))
      expect(other.code).toBe(1)
      expect(other.out).toContain("records other tested tarballs")
    })

    test("records nothing when the artifact is not the one the gates job output", () => {
      const { dir, env: base } = workdir()
      packed(dir)
      expect(run(record, dir, env(base, "0".repeat(64))).code).not.toBe(0)
      expect(log(path.join(dir, "gh/log"))).toEqual([])
    })
  })

  describe("gates-status", () => {
    const status = script(step(all["gates-status"], "Commit status release/gates"))
    test.each(["failure", "success"])("sets release/gates to %s on the release commit", (result) => {
      const { dir, env } = workdir()
      const r = run(status, dir, { ...env, GATES: result, VERSION, RELEASE_SHA: "a".repeat(40), GITHUB_REPOSITORY: "o/r", RUN_URL: "https://example.invalid/run" })
      expect(r.code, r.out).toBe(0)
      const set = readFileSync(path.join(dir, "gh/statuses"), "utf8")
      expect(set).toContain(`repos/o/r/statuses/${"a".repeat(40)}`)
      expect(set).toContain(`state=${result}`)
      expect(set).toContain("context=release/gates")
      // The plan reads the version back from the description.
      expect(set).toContain(`description=${gatesStatus(result as "failure" | "success").trim().split(" ").slice(1).join(" ")}`)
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
    })

    test("in finish mode, releases the registry's tarballs only if they reproduce the recorded SHA256SUMS", () => {
      const { dir, env } = workdir()
      packed(dir)
      const recorded = readFileSync(path.join(dir, "release-assets", "SHA256SUMS"))
      for (const name of NAMES) onRegistry(dir, name)
      rmTarballs(dir)
      const finish = { ...env, VERSION, MODE: "finish", SUMS_SHA256: "", GITHUB_REPOSITORY: "o/r" }
      // Nothing recorded: published by other means, never released as tested.
      const none = run(fetch, dir, finish)
      expect(none.code).toBe(1)
      expect(none.out).toContain("No tested SHA256SUMS is recorded")
      // Recorded by the publishing run.
      writeFileSync(path.join(dir, "gh", "recorded"), recorded)
      expect(run(fetch, dir, finish).code).toBe(0)
      // Recorded, but for other tarballs.
      writeFileSync(path.join(dir, "gh", "recorded"), "0000  tanksterai-css-1.0.0.tgz\n")
      const other = run(fetch, dir, finish)
      expect(other.code).toBe(1)
      expect(other.out).toContain("are not the ones the publishing run tested")
    })

    test("fails when a downloaded tarball does not match the registry's integrity", () => {
      const { dir, env } = workdir()
      for (const name of NAMES) onRegistry(dir, name, VERSION, name === "react")
      const r = run(fetch, dir, { ...env, VERSION, MODE: "finish", SUMS_SHA256: "", GITHUB_REPOSITORY: "o/r" })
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

    test("fails, saying why, when GitHub refuses tags on a commit whose workflow files are not main's", () => {
      // The first 1.0.0 run failed exactly so: its release commit predated a workflow change on main.
      const { dir, env } = workdir()
      const origin = path.join(dir, "origin.git")
      git(dir, "init", "-q", "--bare", "-b", "main", origin)
      git(dir, "clone", "-q", origin, "work")
      const work = path.join(dir, "work")
      const commit = (ci: string, m: string) => {
        mkdirSync(path.join(work, ".github/workflows"), { recursive: true })
        writeFileSync(path.join(work, ".github/workflows/ci.yml"), ci)
        git(work, "add", "-A")
        git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "-m", m)
        return git(work, "rev-parse", "HEAD")
      }
      const old = commit("name: ci\n", "version packages")
      const head = commit("name: ci\nshell: bash\n", "a workflow change")
      git(work, "push", "-q", "origin", "HEAD:main")
      strict(origin)
      mkdirSync(path.join(work, ".bin"))
      for (const f of ["gh"]) writeFileSync(path.join(work, ".bin", f), readFileSync(path.join(dir, ".bin", f)), { mode: 0o755 })
      const refused = run(tagging, work, { ...env, VERSION, RELEASE_SHA: old })
      expect(refused.code).toBe(1)
      expect(refused.out).toContain("without `workflows` permission")
      expect(refused.out).toContain("GitHub refused the tags of 1.0.0")
      expect(remoteTags(work)).toBe("")
      // A fresh checkout, as the next run has: the refused tags were only ever local.
      for (const t of git(work, "tag", "-l").split("\n").filter(Boolean)) git(work, "tag", "-d", t)
      const ok = run(tagging, work, { ...env, VERSION, RELEASE_SHA: head })
      expect(ok.code, ok.out).toBe(0)
      expect(remoteTags(work)).toContain(`refs/tags/@tanksterai/css@${VERSION}`)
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
      // The tarballs are checked against SHA256SUMS but never attached: the repository's Releases are public.
      expect(files).toEqual(["release-assets/SHA256SUMS", `sbom/tankster-ui-${VERSION}.spdx.json`].sort())
      expect(files.some((f) => f.endsWith(".tgz"))).toBe(false)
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
      expect(state(dir, "assets").split("\n")).toContain(`tankster-ui-${VERSION}.spdx.json`)
      expect(state(dir, "assets").split("\n").some((a) => a.endsWith(".tgz"))).toBe(false)
    })

    test("leaves a published Release that has every asset exactly as it is (only the tags were missing)", () => {
      const { dir, env } = ready()
      writeFileSync(path.join(dir, "gh/exists"), "")
      writeFileSync(path.join(dir, "gh/draft"), "false\n")
      writeFileSync(path.join(dir, "gh/assets"), ["SHA256SUMS", `tankster-ui-${VERSION}.spdx.json`].join("\n") + "\n")
      const r = run(releasing, dir, env)
      expect(r.code, r.out).toBe(0)
      expect(r.out).toContain("already published with every asset")
      expect(calls(dir).filter((l) => /^gh release (create|upload|edit)/.test(l))).toEqual([])
      expect(readFileSync(path.join(dir, "out"), "utf8")).toContain("url=https://example.invalid/release")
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

  describe("notify", () => {
    const ntfy = script(step(all.notify, "ntfy"))
    const send = (results: Record<string, string>) => {
      const { dir } = workdir()
      fake(dir, "curl", 'printf "%s\\n" "$@" > "$(dirname "$0")/../sent"')
      const base = { NTFY: "https://example.invalid/topic", VERSION, RELEASE_URL: "https://example.invalid/release", RUN_URL: "https://example.invalid/run" }
      const r = run(ntfy, dir, { ...base, GATES: "success", SBOM: "success", RECORD: "success", PUBLISH: "success", RELEASE: "success", ...results })
      expect(r.code, r.out).toBe(0)
      return readFileSync(path.join(dir, "sent"), "utf8")
    }

    test("says what to do, and that re-running does not help after refused tags", () => {
      expect(send({})).toContain(`Tankster UI ${VERSION} released`)
      const refused = send({ RECORD: "failure", PUBLISH: "skipped", RELEASE: "skipped" })
      expect(refused).toContain("record failure")
      expect(refused).toContain("The tags were refused or the draft Release failed, so nothing was published")
      expect(refused).not.toContain("Re-run the failed jobs of this run.")
      const gates = send({ GATES: "failure", RECORD: "skipped", PUBLISH: "skipped", RELEASE: "skipped" })
      expect(gates).toContain("later pushes skip 1.0.0 until it is run with retry-gates")
      expect(send({ PUBLISH: "failure", RELEASE: "skipped" })).toContain("Re-run the failed jobs of this run.")
      expect(all.notify).toMatch(/needs: \[plan, gates, sbom, record, publish, release\]/)
    })
  })

  describe("the whole chain, against fakes as strict as GitHub", () => {
    /**
     * main as it was for the first 1.0.0 run: the version set, then a workflow change, then the push.
     * The origin refuses a new ref on a commit whose workflow files are not main's, and gh refuses a
     * draft on a missing tag or one targeting such a commit, as GitHub does with the workflow's token.
     */
    function main(o: { tagged?: boolean } = {}) {
      const { dir, env } = workdir()
      const origin = path.join(dir, "origin.git")
      git(dir, "init", "-q", "--bare", "-b", "main", origin)
      git(dir, "clone", "-q", origin, "work")
      const work = path.join(dir, "work")
      const commit = (m: string) => {
        git(work, "add", "-A")
        git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-q", "--allow-empty", "-m", m)
        return git(work, "rev-parse", "HEAD")
      }
      const versions = (v: string) => {
        for (const name of NAMES) {
          mkdirSync(path.join(work, "packages", name), { recursive: true })
          writeFileSync(path.join(work, "packages", name, "package.json"), `{\n  "name": "@tanksterai/${name}",\n  "version": "${v}"\n}\n`)
        }
      }
      writeFileSync(path.join(work, ".gitignore"), ".bin/\nrelease-assets/\nsbom/\nscripts\nout*\nsummary\n*.err\nrecorded\n")
      mkdirSync(path.join(work, ".changeset"))
      writeFileSync(path.join(work, ".changeset/README.md"), "")
      mkdirSync(path.join(work, ".github/workflows"), { recursive: true })
      writeFileSync(path.join(work, ".github/workflows/ci.yml"), "name: ci\n")
      versions("0.0.0")
      commit("start")
      versions(VERSION)
      const versionCommit = commit("version packages (#6)")
      writeFileSync(path.join(work, ".github/workflows/ci.yml"), "name: ci\ndefaults:\n  run:\n    shell: bash\n")
      commit("fix(release): bash in every container job (#7)")
      writeFileSync(path.join(work, "README.md"), "pushed")
      const pushed = commit("the push that runs the release")
      git(work, "push", "-q", "origin", "HEAD:main")
      if (o.tagged) {
        // An earlier run tagged the version commit, then main's workflow files changed.
        for (const name of NAMES) git(work, "-c", "user.name=t", "-c", "user.email=t@example.com", "tag", "-a", `@tanksterai/${name}@${VERSION}`, "-m", name, versionCommit)
        git(work, "push", "-q", "origin", "--tags")
      }
      strict(origin)
      mkdirSync(path.join(work, ".bin"))
      for (const f of ["npm", "gh", "sleep"]) writeFileSync(path.join(work, ".bin", f), readFileSync(path.join(dir, ".bin", f)), { mode: 0o755 })
      symlinkSync(path.resolve(import.meta.dirname, "../scripts"), path.join(work, "scripts"))
      const base = {
        ...env,
        FAKE_ORIGIN: origin,
        GITHUB_SHA: pushed,
        GITHUB_REPOSITORY: "o/r",
        GITHUB_STEP_SUMMARY: path.join(work, "summary"),
        RUN_URL: "https://example.invalid/run",
      }
      return { dir, work, base, versionCommit, pushed, gh: path.join(dir, "gh") }
    }
    const decide = script(step(all.plan, "Decide"))
    const outputs = (file: string) => Object.fromEntries(readFileSync(file, "utf8").trim().split("\n").map((l) => l.split("=", 2) as [string, string]))

    test("plan, gates, record, publish and release run through and leave the version released", () => {
      const { work, base, pushed, gh } = main()
      // plan
      const p = run(decide, work, { ...base, GITHUB_OUTPUT: path.join(work, "out-plan") })
      expect(p.code, p.out).toBe(0)
      const plan = outputs(path.join(work, "out-plan"))
      expect(plan).toMatchObject({ mode: "publish", version: VERSION, sha: pushed })
      const job = { ...base, VERSION, RELEASE_SHA: plan.sha }
      // gates: the tested artifact, and the job output vouching for it
      mkdirSync(path.join(work, "release-assets"))
      const sums = packed(work)
      // gates-status
      const s = run(script(step(all["gates-status"], "Commit status release/gates")), work, { ...job, GATES: "success" })
      expect(s.code, s.out).toBe(0)
      expect(readFileSync(path.join(gh, "statuses"), "utf8")).toContain(`description=The release gates of ${VERSION} passed.`)
      // record: the tags first, then the draft with the tested sums on the tag
      for (const name of ["Tag each package", "Record the tested SHA256SUMS"]) {
        const r = run(script(step(all.record, name)), work, { ...job, SUMS_SHA256: sums })
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      for (const name of NAMES) expect(git(work, "rev-parse", `refs/tags/@tanksterai/${name}@${VERSION}^{commit}`)).toBe(pushed)
      expect(git(work, "ls-remote", "--tags", "origin")).toContain(`refs/tags/@tanksterai/react@${VERSION}^{}`)
      // publish
      for (const name of ["The tarballs are the ones the gates job packed", "Publish to GitHub Packages"]) {
        const r = run(script(step(all.publish, name)), work, { ...job, SUMS_SHA256: sums })
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      // release, on a fresh runner: the tarballs come from the registry
      rmTarballs(work)
      mkdirSync(path.join(work, "sbom"))
      const sbom = path.join(work, "sbom", `tankster-ui-${VERSION}.spdx.json`)
      writeFileSync(sbom, "{}")
      const release = { ...job, MODE: "publish", SUMS_SHA256: sums, SBOM_SHA256: sha256(sbom), GITHUB_OUTPUT: path.join(work, "out-release") }
      for (const name of ["The published tarballs, from the registry", "Tag each package", "GitHub Release with the changelog, SBOM and checksums"]) {
        const r = run(script(step(all.release, name)), work, release)
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      expect(readFileSync(path.join(gh, "draft"), "utf8").trim()).toBe("false")
      // The next push to main finds it released.
      const again = run(decide, work, { ...base, GITHUB_OUTPUT: path.join(work, "out-again") })
      expect(again.code, again.out).toBe(0)
      expect(outputs(path.join(work, "out-again")).mode).toBe("none")
    }, RELEASE_TEST_TIMEOUT)

    /**
     * Runs the chain on a version tagged on a commit whose workflow files are no longer main's.
     * GitHub refuses only new refs there; Release operations on the existing tag were probed and
     * accepted (draft --verify-tag, upload, --clobber, download, --draft=false, delete). With `draft`,
     * an earlier run already recorded these tested SHA256SUMS on a draft Release and published nothing.
     */
    function finishTagged(o: { draft?: boolean } = {}) {
      const { work, base, versionCommit, gh } = main({ tagged: true })
      const job = { ...base, VERSION, RELEASE_SHA: versionCommit }
      mkdirSync(path.join(work, "release-assets"))
      const sums = packed(work)
      if (o.draft) {
        writeFileSync(path.join(gh, "exists"), "")
        writeFileSync(path.join(gh, "draft"), "true\n")
        writeFileSync(path.join(gh, "assets"), "SHA256SUMS\n")
        writeFileSync(path.join(gh, "recorded"), readFileSync(path.join(work, "release-assets", "SHA256SUMS")))
      }
      const p = run(decide, work, { ...base, GITHUB_OUTPUT: path.join(work, "out-plan") })
      expect(p.code, p.out).toBe(0)
      expect(outputs(path.join(work, "out-plan"))).toMatchObject({ mode: "publish", sha: versionCommit })
      for (const name of ["Tag each package", "Record the tested SHA256SUMS"]) {
        const r = run(script(step(all.record, name)), work, { ...job, SUMS_SHA256: sums })
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      for (const name of ["The tarballs are the ones the gates job packed", "Publish to GitHub Packages"]) {
        const r = run(script(step(all.publish, name)), work, { ...job, SUMS_SHA256: sums })
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      rmTarballs(work)
      mkdirSync(path.join(work, "sbom"))
      const sbom = path.join(work, "sbom", `tankster-ui-${VERSION}.spdx.json`)
      writeFileSync(sbom, "{}")
      const release = { ...job, MODE: "publish", SUMS_SHA256: sums, SBOM_SHA256: sha256(sbom), GITHUB_OUTPUT: path.join(work, "out-release") }
      for (const name of ["The published tarballs, from the registry", "Tag each package", "GitHub Release with the changelog, SBOM and checksums"]) {
        const r = run(script(step(all.release, name)), work, release)
        expect(r.code, `${name}\n${r.out}`).toBe(0)
      }
      expect(readFileSync(path.join(gh, "draft"), "utf8").trim()).toBe("false")
      const again = run(decide, work, { ...base, GITHUB_OUTPUT: path.join(work, "out-again") })
      expect(again.code, again.out).toBe(0)
      expect(outputs(path.join(work, "out-again")).mode).toBe("none")
      return { gh }
    }

    test("finishes a version tagged on a commit whose workflow files are no longer main's", () => {
      finishTagged()
    }, RELEASE_TEST_TIMEOUT)

    test("finishes 1.0.0 as its first publish left it: tagged, a draft holding the tested SHA256SUMS, nothing published", () => {
      const { gh } = finishTagged({ draft: true })
      const calls = log(path.join(gh, "log"))
      // The draft is reused, never created again, and only the release job uploads to it.
      expect(calls.filter((l) => l.startsWith("gh release create"))).toEqual([])
      expect(calls.filter((l) => l.startsWith("gh release upload"))).toHaveLength(1)
      expect(readFileSync(path.join(gh, "assets"), "utf8")).toContain(`tankster-ui-${VERSION}.spdx.json`)
    }, RELEASE_TEST_TIMEOUT)

    test("the first run's release commit (the version commit, before a workflow change) is refused, as GitHub refused it", () => {
      const { work, base, versionCommit, gh } = main()
      const job = { ...base, VERSION, RELEASE_SHA: versionCommit }
      mkdirSync(path.join(work, "release-assets"))
      const sums = packed(work)
      const tag = run(script(step(all.record, "Tag each package")), work, job)
      expect(tag.code).toBe(1)
      expect(tag.out).toContain("without `workflows` permission")
      // The old record step's draft, targeting that commit, is refused too.
      const draft = run(`gh release create "@tanksterai/css@${VERSION}" --repo o/r --draft --target "${versionCommit}" --title t --notes n`, work, job)
      expect(draft.code).toBe(1)
      expect(draft.out).toContain("HTTP 403: Resource not accessible by integration")
      expect(existsSync(path.join(gh, "exists"))).toBe(false)
      expect(sums).toMatch(/^[0-9a-f]{64}$/)
    }, RELEASE_TEST_TIMEOUT)
  })

  /** Removes the gates' tarballs, so the release job's step has to download them. */
  function rmTarballs(dir: string) {
    for (const name of NAMES) execFileSync("rm", ["-f", path.join(dir, "release-assets", tarball(name))])
    execFileSync("rm", ["-f", path.join(dir, "release-assets", "SHA256SUMS")])
  }
})
