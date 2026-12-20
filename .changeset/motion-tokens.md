---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add motion tokens by role. Durations `--duration-feedback` (150 ms), `--duration-state` (250 ms), `--duration-overlay` (450 ms) and `--duration-hero` (700 ms, once per screen); matching easings `--easing-feedback`, `-state`, `-overlay`, `-hero` and a new `--easing-exit`; an exit factor `--motion-exit-factor` (0.6) and a stagger ceiling `--motion-stagger-step` / `--motion-stagger-ceiling`. Tailwind gets `duration-feedback|state|overlay|hero` (and `-exit` variants) and `ease-feedback|state|overlay|hero|exit`. Components adopt them only where the value was already the same, so nothing looks different. The 1.9.0 utilities `duration-150` and `duration-(--duration-base)` stay as deprecated aliases with the same values, so nothing that uses them breaks; they are removed in a future major. `test/budgets.test.ts` now checks the tokens, bans `transition: all` and keeps the infinite-animation cap.
