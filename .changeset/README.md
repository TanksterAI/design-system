# Changesets

Every pull request that changes something under `packages/` adds a changeset: run `npx changeset`,
pick the packages, the size of the change and write one line for the changelog. CI fails a pull
request that touches `packages/` without one (`npx changeset --empty` records a change that ships
nothing).

- **major**: removing or renaming a token, CSS class, `data-slot`, recipe, component, prop or prop
  value; changing markup that HTML-recipe users copy; dropping the `--tk-*` aliases. The
  breaking-change gate (`scripts/breaking.mjs`) fails a removal without one.
- **minor**: adding any of those; a colour or spacing change that still passes the contrast contract
  (write "Visual change:" at the start of the line).
- **patch**: fixes.

The three packages are a fixed group: they always release together, on one version.

**Pre-releases** go out under the `next` dist-tag: `npx changeset pre enter next`, commit, and the
next "Version packages" pull request produces `x.y.z-next.n`. `npx changeset pre exit` when done.
