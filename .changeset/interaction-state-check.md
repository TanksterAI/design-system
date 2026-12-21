---
"@tanksterai/tokens": minor
"@tanksterai/css": minor
"@tanksterai/react": minor
---

Add `checkInteractionStates` to `@tanksterai/css/ui-checks`, and an opt-in `states` option to `defineUiChecks` (off by default; pass `true` or `{ hoverExempt, maxControls }`). It hovers and presses every interactive control with a real mouse and fails one whose colour, background, border, shadow, outline, text decoration, opacity or transform does not change (on hover, and again on press); text fields, `select`, hidden inputs and `data-hover-exempt` controls are exempt (`HOVER_EXEMPT`, which a product can extend). Disabled controls (`disabled` or `aria-disabled`) must be marked inactive, must not show the pointer cursor and must not trap focus. Clicks are cancelled while it runs. Stacked on the focus-indicator check; products that want it add `states: true` after they move to this release.
