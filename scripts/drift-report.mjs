// The weekly UI version drift report (.github/workflows/drift-report.yml).
//
// For every product in DRIFT_CONSUMERS it reads, through the contents API, the version of
// @tanksterai/css the product pins (its lockfile, package.json or tankster.version file), and the
// version its public page actually serves (<meta name="tankster-ui">), where it has one. It then
// rewrites one pinned issue, "UI version drift", and sends an ntfy alert when a product is on an
// unsupported major, more than one minor behind for longer than the grace period, on a version with a
// published advisory, when its live page has served a different version from the one it pins since the
// last report, or when GitHub Packages use is above 80% of the plan's allowance.
//
// The table names each product, the version it runs and any advisory it is exposed to, so it is
// written to the issue only while this repository is private. In a public repository (its issues,
// Actions logs and job summaries are public) the whole report goes to the owner's private ntfy topic
// instead, and nothing about the products is logged. See destination() below.
//
// A report over ntfy's 4 KB message limit arrives as an attachment.
//
// Environment: DRIFT_CONSUMERS (the product list, JSON; see the README), DRIFT_REPORT_TOKEN (fine-grained, read-only, the consumer repositories), GITHUB_TOKEN
// (this repository: issues and releases), ALERT_NTFY_URL (optional), GITHUB_REPOSITORY.
import { readFileSync } from "node:fs"
import path from "node:path"

const ROOT = path.resolve(import.meta.dirname, "..")
const PACKAGE = "@tanksterai/css"
const ISSUE_TITLE = "UI version drift"
const STATE = /<!-- drift-state (\{.*?\}) -->/s
const API = "https://api.github.com"
const DAY = 86_400_000
// GitHub Team: 2 GB of package storage and 10 GB of data transfer a month.
const QUOTA = { storageGb: 2, transferGb: 10 }

/** @typedef {{ major: number, minor: number, patch: number, pre: string }} Version */

/** @param {string | null | undefined} v @returns {Version | null} */
export function parse(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([\w.]+))?$/.exec(String(v ?? "").trim())
  return m ? { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] ?? "" } : null
}

/** @param {Version} a @param {Version} b */
export function compare(a, b) {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch || (a.pre === b.pre ? 0 : a.pre === "" ? 1 : b.pre === "" ? -1 : a.pre < b.pre ? -1 : 1)
}

/**
 * The @tanksterai/css version a file pins, from a package-lock.json, a pnpm-lock.yaml, a package.json
 * or a tankster.version file ("css@1.2.3" or "1.2.3").
 * @param {string} file
 * @param {string} text
 * @returns {string | null}
 */
export function pinnedVersion(file, text) {
  if (file.endsWith("package-lock.json")) {
    const lock = JSON.parse(text)
    for (const [key, entry] of Object.entries(lock.packages ?? {})) {
      if (key.endsWith(`node_modules/${PACKAGE}`)) return /** @type {any} */ (entry).version ?? null
    }
    return null
  }
  if (file.endsWith("pnpm-lock.yaml")) {
    const m = new RegExp(`['"]?${PACKAGE.replace("/", "\\/")}['"]?:\\s*\\n\\s*specifier:[^\\n]*\\n\\s*version:\\s*([\\w.-]+)`).exec(text) ??
      new RegExp(`/?${PACKAGE.replace("/", "\\/")}@(\\d+\\.\\d+\\.\\d+[\\w.-]*)`).exec(text)
    return m?.[1] ?? null
  }
  if (file.endsWith("package.json")) {
    const pkg = JSON.parse(text)
    const range = pkg.dependencies?.[PACKAGE] ?? pkg.devDependencies?.[PACKAGE]
    return range ? String(range).replace(/^[\^~=v]/, "") : null
  }
  const m = /(?:css@)?(\d+\.\d+\.\d+(?:-[\w.]+)?)/.exec(text)
  return m?.[1] ?? null
}

/**
 * Whether a version is inside a GitHub advisory range such as ">= 1.2.0, < 1.4.1" or "<= 1.0.3".
 * @param {Version} version
 * @param {string} range
 */
export function inRange(version, range) {
  return range.split(",").every((part) => {
    const m = /^\s*(<=|>=|<|>|=)?\s*(\S+)\s*$/.exec(part)
    const bound = m && parse(m[2])
    if (!m || !bound) return false
    const c = compare(version, bound)
    return { "<": c < 0, "<=": c <= 0, ">": c > 0, ">=": c >= 0, "=": c === 0, undefined: c === 0 }[String(m[1])] ?? false
  })
}

/**
 * Why a product needs attention, given the releases (newest first, with their dates).
 * @param {Version | null} pinned
 * @param {{ version: Version, date: number }[]} releases
 * @param {{ ranges: string[], id: string }[]} advisories
 * @param {number} now
 * @param {{ supportWindowDays: number, minorGraceDays: number }} policy
 */
export function assess(pinned, releases, advisories, now, policy) {
  /** @type {string[]} */
  const alerts = []
  const stable = releases.filter((r) => !r.version.pre)
  const latest = stable[0]?.version
  if (!pinned || !latest) return { alerts, behind: null, daysBehind: null }
  const newer = stable.filter((r) => compare(r.version, pinned) > 0)
  const firstNewer = newer.at(-1)
  const daysBehind = firstNewer ? Math.floor((now - firstNewer.date) / DAY) : 0
  if (pinned.major < latest.major) {
    // The previous major is supported for the window after the next major ships; older ones are not.
    const nextMajor = stable.filter((r) => r.version.major === pinned.major + 1).at(-1)
    const expired = !nextMajor || now - nextMajor.date > policy.supportWindowDays * DAY
    if (pinned.major < latest.major - 1 || expired) alerts.push(`on unsupported major ${pinned.major} (latest ${latest.major})`)
  } else {
    // More than one minor behind, and has been for longer than the grace period.
    const sameMajor = stable.filter((r) => r.version.major === pinned.major && r.version.minor >= pinned.minor + 2)
    const since = sameMajor.at(-1)
    if (since && now - since.date > policy.minorGraceDays * DAY) {
      alerts.push(`${latest.minor - pinned.minor} minors behind for ${Math.floor((now - since.date) / DAY)} days`)
    }
  }
  for (const a of advisories) if (a.ranges.some((r) => inRange(pinned, r))) alerts.push(`on a version with advisory ${a.id}`)
  const behind = `${latest.major - pinned.major} major, ${pinned.major === latest.major ? latest.minor - pinned.minor : "-"} minor`
  return { alerts, behind, daysBehind }
}

/**
 * The products to check, from the DRIFT_CONSUMERS secret. The list names repositories, so it is never
 * committed here, and an error never quotes it.
 * @param {string | undefined} raw
 * @returns {{ product: string, repo: string, files: string[], url: string | null }[]}
 */
export function consumers(raw) {
  /** @type {any} */
  let list = null
  try {
    list = JSON.parse(raw ?? "")
  } catch {
    list = null
  }
  const ok = (/** @type {any} */ c) => typeof c?.product === "string" && typeof c.repo === "string" && Array.isArray(c.files) && c.files.every((/** @type {any} */ f) => typeof f === "string") && (c.url === null || typeof c.url === "string")
  if (!Array.isArray(list) || !list.length || !list.every(ok)) throw new Error("DRIFT_CONSUMERS must be a non-empty JSON array of { product, repo, files, url } (see the README).")
  return list
}

/** @param {string} url @param {string | undefined} token @param {RequestInit} [init] */
async function gh(url, token, init = {}) {
  const res = await fetch(url.startsWith("http") ? url : `${API}${url}`, {
    ...init,
    headers: {
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  })
  if (!res.ok) throw new Error(`${init.method ?? "GET"} ${url}: ${res.status}`)
  return res.status === 204 ? null : res.json()
}

/**
 * Where the report may be written. Only a repository GitHub says is private gets the issue; anything
 * else (public, or the answer missing because the call failed) sends it to ntfy only. Fails closed.
 * @param {any} repoInfo the GET /repos/{owner}/{repo} response, or null
 * @returns {"issue" | "ntfy-only"}
 */
export function destination(repoInfo) {
  return repoInfo !== null && typeof repoInfo === "object" && repoInfo.private === true ? "issue" : "ntfy-only"
}

/**
 * Since when a product's live page has served a version other than its pin, for the alert that
 * fires once that has lasted a day. The issue keeps this between weekly runs. Without the issue
 * (ntfy-only) nothing is kept, so a mismatch is reported the first time it is seen, not never.
 * @param {Record<string, number>} saved @param {string} product @param {number} now @param {"issue" | "ntfy-only"} where
 */
export function mismatchSince(saved, product, now, where) {
  return where === "issue" ? (saved[product] ?? now) : now - DAY
}

/** @param {string} title @param {string} body @param {string} priority @param {{ click?: string, markdown?: boolean }} [options] */
async function notify(title, body, priority = "default", options = {}) {
  const topic = process.env.ALERT_NTFY_URL
  if (!topic) {
    console.log(`::notice title=No ntfy topic::ALERT_NTFY_URL is not set, so this alert was not sent: ${title}`)
    return
  }
  const res = await fetch(topic, {
    method: "POST",
    headers: { title, priority, tags: "art", ...(options.click ? { click: options.click } : {}), ...(options.markdown ? { markdown: "yes" } : {}) },
    body,
  })
  console.log(res.ok ? `ntfy: sent "${title}"` : `::warning::ntfy refused the alert (${res.status})`)
}

async function main() {
  const config = JSON.parse(readFileSync(path.join(ROOT, "drift/policy.json"), "utf8"))
  const products = consumers(process.env.DRIFT_CONSUMERS)
  const readToken = process.env.DRIFT_REPORT_TOKEN
  const repoToken = process.env.GITHUB_TOKEN
  const repo = process.env.GITHUB_REPOSITORY ?? "TanksterAI/design-system"
  const now = Date.now()
  /** @type {any} */
  let repoInfo = null
  try {
    repoInfo = await gh(`/repos/${repo}`, repoToken)
  } catch (e) {
    console.log(`::warning::Could not ask whether this repository is private (${/** @type {Error} */ (e).message}), so the report goes to ntfy only.`)
  }
  const where = destination(repoInfo)

  // Releases of this repository: one GitHub Release per version, tagged @tanksterai/css@x.y.z.
  /** @type {{ version: Version, date: number, tag: string }[]} */
  const releases = []
  for (const r of /** @type {any[]} */ (await gh(`/repos/${repo}/releases?per_page=100`, repoToken))) {
    const v = parse(String(r.tag_name).split("@").pop())
    if (String(r.tag_name).startsWith(`${PACKAGE}@`) && v && !r.draft) releases.push({ version: v, date: Date.parse(r.published_at), tag: r.tag_name })
  }
  releases.sort((a, b) => compare(b.version, a.version))
  const latest = releases.find((r) => !r.version.pre)

  /** @type {{ id: string, ranges: string[] }[]} */
  let advisories = []
  try {
    const list = /** @type {any[]} */ (await gh(`/repos/${repo}/security-advisories?state=published&per_page=100`, repoToken))
    advisories = list.map((a) => ({
      id: a.ghsa_id,
      ranges: (a.vulnerabilities ?? []).filter((/** @type {any} */ v) => v.package?.name?.startsWith("@tanksterai/")).map((/** @type {any} */ v) => v.vulnerable_version_range ?? ""),
    }))
  } catch (e) {
    console.log(`::warning::Could not read this repository's security advisories (${/** @type {Error} */ (e).message}).`)
  }

  // The previous report's state: when each product's live page first differed from its pin.
  // In a public repository there is no issue, so no state between runs (see mismatchSince).
  const issues = where === "issue" ? /** @type {any[]} */ (await gh(`/repos/${repo}/issues?state=open&per_page=100&creator=github-actions%5Bbot%5D`, repoToken)).filter((i) => i.title === ISSUE_TITLE) : []
  const issue = issues[0]
  /** @type {Record<string, number>} */
  const liveMismatchSince = issue ? JSON.parse(STATE.exec(issue.body ?? "")?.[1] ?? "{}").liveMismatchSince ?? {} : {}
  /** @type {Record<string, number>} */
  const nextState = {}

  const rows = []
  /** @type {string[]} */
  const alerts = []
  for (const c of products) {
    let pinned = null
    let source = ""
    let error = ""
    for (const file of c.files) {
      try {
        const res = /** @type {any} */ (await gh(`/repos/${c.repo}/contents/${file}`, readToken, { headers: { accept: "application/vnd.github.raw+json" } }))
        const text = typeof res === "string" ? res : JSON.stringify(res)
        pinned = pinnedVersion(file, text)
        if (pinned) {
          source = file
          break
        }
      } catch (e) {
        const msg = /** @type {Error} */ (e).message
        if (!msg.endsWith(": 404")) error = msg
      }
    }
    let live = null
    if (c.url) {
      try {
        const html = await (await fetch(c.url, { redirect: "follow" })).text()
        live = /<meta\s+name="tankster-ui"\s+content="css@([^"]+)"/.exec(html)?.[1] ?? null
      } catch {
        live = null
      }
    }
    const v = parse(pinned)
    const { alerts: why, behind, daysBehind } = assess(v, releases, advisories, now, config)
    if (live && pinned && live !== pinned) {
      const since = mismatchSince(liveMismatchSince, c.product, now, where)
      nextState[c.product] = since
      if (now - since >= DAY) why.push(`its live page serves ${live} but it pins ${pinned} (since ${new Date(since).toISOString().slice(0, 10)})`)
    }
    for (const w of why) alerts.push(`${c.product}: ${w}`)
    let renovate = ""
    try {
      const prs = /** @type {any[]} */ (await gh(`/repos/${c.repo}/pulls?state=open&per_page=100`, readToken))
      const pr = prs.find((p) => /@tanksterai/i.test(p.title))
      if (pr) renovate = `[#${pr.number}](${pr.html_url}), ${Math.floor((now - Date.parse(pr.created_at)) / DAY)} days open`
    } catch {
      renovate = ""
    }
    rows.push(
      `| ${c.product} | \`${c.repo}\` | ${pinned ? `${pinned} (${source})` : error ? `unreadable (${error})` : "not migrated"} | ${c.url ? (live ?? "no meta tag") : "no public page"} | ${behind ?? "-"} | ${daysBehind ?? "-"} | ${renovate || "-"} | ${why.join("; ") || "ok"} |`,
    )
  }

  // GitHub Packages use against the plan's allowance (needs billing read on the token; skipped otherwise).
  let quota = "unknown (DRIFT_REPORT_TOKEN cannot read the organisation's billing usage)"
  try {
    const org = repo.split("/")[0]
    const usage = /** @type {any} */ (await gh(`/organizations/${org}/settings/billing/usage`, readToken))
    const month = new Date().toISOString().slice(0, 7)
    const items = (usage.usageItems ?? []).filter((/** @type {any} */ i) => i.product === "packages" && String(i.date).startsWith(month))
    const storage = items.filter((/** @type {any} */ i) => /storage/i.test(i.sku)).reduce((/** @type {number} */ a, /** @type {any} */ i) => Math.max(a, i.quantity), 0)
    const transfer = items.filter((/** @type {any} */ i) => /transfer|bandwidth/i.test(i.sku)).reduce((/** @type {number} */ a, /** @type {any} */ i) => a + i.quantity, 0)
    quota = `storage ${storage.toFixed(2)} of ${QUOTA.storageGb} GB, downloads ${transfer.toFixed(2)} of ${QUOTA.transferGb} GB this month`
    if (storage > 0.8 * QUOTA.storageGb || transfer > 0.8 * QUOTA.transferGb) alerts.push(`GitHub Packages above 80%: ${quota}`)
  } catch (e) {
    console.log(`::notice::Package quota not read: ${/** @type {Error} */ (e).message}`)
  }

  const body = [
    `Updated ${new Date(now).toISOString().slice(0, 16).replace("T", " ")} UTC by the [drift report](https://github.com/${repo}/actions/workflows/drift-report.yml). Latest release: ${latest ? `**${latest.tag}**` : "none yet"}.`,
    "",
    "| Product | Repository | Pins | Live | Behind | Days behind | Renovate PR | Needs attention |",
    "| --- | --- | --- | --- | --- | --- | --- | --- |",
    ...rows,
    "",
    `**GitHub Packages:** ${quota}.`,
    "",
    "Support policy: the latest major gets everything; the previous major gets security and accessibility fixes for 90 days after the next major ships; anything older is unsupported. A product more than one minor behind for over 14 days is flagged.",
    "",
    `<!-- drift-state ${JSON.stringify({ liveMismatchSince: nextState })} -->`,
  ].join("\n")

  if (where === "ntfy-only") {
    // Nowhere else may hold the report, so without the topic it would be lost: fail instead.
    if (!process.env.ALERT_NTFY_URL) throw new Error("This repository is not private, so the drift report goes only to ntfy, and ALERT_NTFY_URL is not set. Set it, or the report is lost.")
    console.log("This repository is not private, so the report is not written to an issue or this log; it goes to the private ntfy topic.")
    const title = alerts.length ? `Tankster UI drift: ${alerts.length} to look at` : "Tankster UI drift: nothing needs attention"
    const report = body.replace(STATE, "").trim()
    await notify(title, alerts.length ? `${alerts.map((a) => `- ${a}`).join("\n")}\n\n${report}` : report, alerts.length ? "high" : "low", { markdown: true })
    return
  }

  if (issue) {
    await gh(`/repos/${repo}/issues/${issue.number}`, repoToken, { method: "PATCH", body: JSON.stringify({ body }) })
    console.log(`updated issue #${issue.number}`)
  } else {
    const created = /** @type {any} */ (await gh(`/repos/${repo}/issues`, repoToken, { method: "POST", body: JSON.stringify({ title: ISSUE_TITLE, body }) }))
    console.log(`created issue #${created.number}`)
    try {
      await gh("/graphql", repoToken, { method: "POST", body: JSON.stringify({ query: "mutation($id:ID!){pinIssue(input:{issueId:$id}){issue{number}}}", variables: { id: created.node_id } }) })
    } catch (e) {
      console.log(`::notice::Could not pin the issue (${/** @type {Error} */ (e).message}); pin it once by hand.`)
    }
  }

  if (alerts.length) await notify(`Tankster UI drift: ${alerts.length} to look at`, alerts.join("\n"), "high", { click: `https://github.com/${repo}/issues` })
  else console.log("Nothing needs attention.")
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  main().catch((e) => {
    console.error(`::error::${e instanceof Error ? e.message : e}`)
    process.exit(1)
  })
}
