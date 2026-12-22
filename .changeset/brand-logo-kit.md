---
"@tanksterai/css": minor
---

Add the Tankster AI logo kit at `@tanksterai/css/brand/*`: the lightning T (bare, one-colour), the lockup and stacked logo, the dark glass tile and the avatars, and the symbol and lockup of each of the twenty products. Every logo comes as a still and as a light version for white pages, and the marks and symbols at 16, 24 and 32 px (SVG); the company logo also comes as moving files that play their lightning once and then rest. With them come PNG favicons, a `favicon.ico`, app icons, avatars and a link preview. `brand/index.json` lists each file's use.

`@tanksterai/css/favicon.svg` is now the lightning T from the kit, in place of the provisional mark, at the same path, so the head recipes need no change. The `Mark` component stays as it is.

Moving files show their still under reduced motion; none runs script. The products' moving logos, the repeating versions, the videos, and the platform avatars and covers are in the repository (`packages/css/src/brand/once`, `loop`, `motion` and `platforms`) and not in the package.
