---
"@tanksterai/tokens": patch
"@tanksterai/css": patch
"@tanksterai/react": patch
---

Draw the site frame's links and buttons, the navigation and the scrollable table's focus ring in the full `ring` role. They used it at 40% opacity, which measured 1.9:1 on the light theme and 2.9:1 on dark, below the 3:1 the contrast contract proves for the role. Text fields now draw the same full ring on focus, an invalid field shows that ring when focused (it showed no focus indicator), and links and every other default outline use the full role (they were at 50%). A source test now fails a faded focus ring or outline, with no exemption.
