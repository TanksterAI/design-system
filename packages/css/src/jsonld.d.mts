/** A value as JSON that can sit inside a <script> element: <, >, &, U+2028 and U+2029 escaped. */
export declare function jsonLd(value: unknown): string
/** The whole <script type="application/ld+json"> element, with the page's CSP nonce. */
export declare function jsonLdScript(value: unknown, nonce?: string): string
