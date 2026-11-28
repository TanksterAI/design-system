# @tanksterai/tokens

Tankster UI · Ember Glass design tokens: one W3C DTCG 2025.10 source with OKLCH colours, built with Style Dictionary.

| File | What |
| --- | --- |
| `tokens.css` | The Ember Glass names (shadcn/ui's, the glass roles and the Tankster roles) and the shared scales, for dark (default) and light. Themes switch with the `.dark` / `.light` classes or `[data-theme]`, on any element |
| `tankster.css` | The `--tk-*` names TanksterAI/design-tokens used, as literal values in every theme block, for migrating existing CSS. `--tk-accent` is `primary`. Removed in 2.0.0 |
| `tokens.json` | The same values, resolved, with each token's description |
| `SHA256SUMS` | Hashes of the three |
| `tokens/` | The DTCG source |

Most products want `@tanksterai/css` instead, which includes all of this. Private, on GitHub Packages. Source-available, not open source: see LICENSE and NOTICE.
