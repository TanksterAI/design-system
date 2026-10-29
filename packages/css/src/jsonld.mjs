// JSON-LD for the public head recipe, safe to put inside <script type="application/ld+json">.
//
// JSON.stringify alone is not enough there: a description containing "</script>" would end the
// script element early, and anything after it would be parsed as HTML. This escapes <, > and & (and
// U+2028 / U+2029, which older parsers treat as line ends) as JSON unicode escapes, which JSON reads
// back as the same characters. No dependencies: Workers and build scripts import it from @tanksterai/css/jsonld.

// <, >, & and the two line separators. Built from char codes, so this source holds no escape sequence.
const UNSAFE = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, "g")
const BACKSLASH = String.fromCharCode(0x5c)

/**
 * A value as JSON that can sit inside a <script> element.
 * @param {unknown} value
 * @returns {string}
 */
export function jsonLd(value) {
  const json = JSON.stringify(value)
  if (json === undefined) throw new TypeError("jsonLd: the value cannot be serialised as JSON")
  return json.replace(UNSAFE, (c) => `${BACKSLASH}u${c.charCodeAt(0).toString(16).padStart(4, "0")}`)
}

/**
 * The whole <script type="application/ld+json"> element, with the page's CSP nonce.
 * @param {unknown} value
 * @param {string} [nonce]
 * @returns {string}
 */
export function jsonLdScript(value, nonce) {
  const attribute = nonce ? ` nonce="${String(nonce).replace(/[&"<>]/g, (c) => `&#${c.charCodeAt(0)};`)}"` : ""
  return `<script type="application/ld+json"${attribute}>${jsonLd(value)}</script>`
}
