// Structural stand-ins for Playwright's page, test and expect, so this needs no dependency for types.
export interface UiPage {
  keyboard?: { press(key: string): Promise<void> }
  evaluate(fn: any, arg?: any): Promise<any>
  goto(url: string): Promise<unknown>
  viewportSize(): { width: number; height: number } | null
  setViewportSize(size: { width: number; height: number }): Promise<void>
}
/** A page with a keyboard: only checkFocusIndicators needs one. */
export type UiKeyboardPage = UiPage & { keyboard: { press(key: string): Promise<void> } }
export interface UiTest {
  (name: string, body: (fixtures: { page: UiPage }) => Promise<void>): void
  describe(name: string, body: () => void): void
  use(options: { viewport: { width: number; height: number } }): void
}
export type UiExpect = (actual: unknown) => { toEqual(expected: unknown): void }

/** The widths every page is checked at: WCAG 1.4.10's 320 px reflow, a phone, and a desktop. */
export declare const UI_CHECK_WIDTHS: readonly number[]
/** The WCAG 2.2 AA rule tags axe runs. */
export declare const AXE_TAGS: readonly string[]

export interface LayoutOptions {
  /** The smallest gap between two controls, in px. Defaults to the --space-2 token (8 px). */
  minGap?: number
  /** The smallest target, in px each way. Defaults to 24 (WCAG 2.5.8). */
  minTarget?: number
  /** A selector for the part of the page to measure. Defaults to the whole body (and `main` for spill). */
  root?: string
  /** Check that nothing runs past the edges. Default true. */
  spill?: boolean
  /** Open each closed dialog and measure its controls. Default true. */
  dialogs?: boolean
  /** Open every <details> first. Default true. */
  openDetails?: boolean
}

/** Every layout problem on the current page, one line each. Runs in the page. */
export declare function layoutProblems(options?: LayoutOptions): string[]
/** Jumps every animation that ends to its end, leaving endless ones (a spinner) running. Runs in the page; returns how many it finished. */
export declare function finishAnimations(root?: string): number
/** The layout problems on the page Playwright has open: after fonts load, in a viewport as tall as the page (then restored). */
export declare function checkLayout(page: UiPage, options?: LayoutOptions): Promise<string[]>
/** The WCAG 2.2 AA violations axe finds on the page (every <details> open) and in each dialog, one line each. Needs @axe-core/playwright. */
export declare function checkAccessibility(page: UiPage, options?: { tags?: readonly string[]; disable?: string[] }): Promise<string[]>

/** The Tab stops on the page that show no focus indicator, or one painted below 85% opacity (too faint for 3:1), compared before and after focus. Presses Tab as a keyboard user does; maxStops (default 60) must be a positive integer, and hitting it is reported. */
export declare function checkFocusIndicators(page: UiKeyboardPage, options?: { maxStops?: number }): Promise<string[]>

export interface UiChecksConfig {
  routes: readonly string[]
  widths?: readonly number[]
  height?: number
  layout?: LayoutOptions
  axe?: false | { tags?: readonly string[]; disable?: string[] }
  /** Tab through the route and check every stop shows a focus indicator. Off by default; true or an options object turns it on. */
  focus?: boolean | { maxStops?: number }
}
/** Playwright tests for every route at every width: layout invariants, axe and, when `focus` is set, focus indicators. */
export declare function defineUiChecks(test: UiTest, expect: UiExpect, config: UiChecksConfig): void
