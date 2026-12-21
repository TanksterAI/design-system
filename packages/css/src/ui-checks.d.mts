// Structural stand-ins for Playwright's page, test and expect, so this needs no dependency for types.
export interface UiPage {
  keyboard?: { press(key: string): Promise<void> }
  mouse?: { move(x: number, y: number): Promise<void>; down(): Promise<void>; up(): Promise<void> }
  evaluate(fn: any, arg?: any): Promise<any>
  goto(url: string): Promise<unknown>
  viewportSize(): { width: number; height: number } | null
  setViewportSize(size: { width: number; height: number }): Promise<void>
}
/** A page with a keyboard: only checkFocusIndicators needs one. */
export type UiKeyboardPage = UiPage & { keyboard: { press(key: string): Promise<void> } }
/** A page with a mouse and a keyboard: only checkInteractionStates needs one. */
export type UiMousePage = UiPage & { keyboard: { press(key: string): Promise<void> }; mouse: { move(x: number, y: number): Promise<void>; down(): Promise<void>; up(): Promise<void> } }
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

/** The Tab stops on the page that show no focus indicator, or one painted below 85% opacity or under 3:1 against its surface, compared before and after focus. Presses Tab as a keyboard user does; maxStops (default 60) must be a positive integer, and hitting it is reported. */
export declare function checkFocusIndicators(page: UiKeyboardPage, options?: { maxStops?: number }): Promise<string[]>

/** Selectors for controls that need no visible hover or press change of their own: text-entry fields and textarea (their I-beam and focus ring are the interaction), range and colour inputs (pressing changes their value) and `[data-hover-exempt]`. */
export declare const HOVER_EXEMPT: readonly string[]
export interface InteractionStateOptions {
  /** More selectors to exempt from the hover and press checks, added to HOVER_EXEMPT. */
  hoverExempt?: string[]
  /** The most controls to check (default 200); a positive integer. Hitting it is reported. */
  maxControls?: number
}
/** Hovers and presses each interactive control with a real mouse and reports those whose look does not change; checks disabled controls (disabled or aria-disabled) are marked inactive, do not show the pointer and do not trap focus. Clicks, submits and pointer and mouse events are cancelled while it runs. */
export declare function checkInteractionStates(page: UiMousePage, options?: InteractionStateOptions): Promise<string[]>

export interface UiChecksConfig {
  routes: readonly string[]
  widths?: readonly number[]
  height?: number
  layout?: LayoutOptions
  axe?: false | { tags?: readonly string[]; disable?: string[] }
  /** Tab through the route and check every stop shows a focus indicator. Off by default; true or an options object turns it on. */
  focus?: boolean | { maxStops?: number }
  /** Hover, press and disabled-control checks on every route. Off by default; true or an options object turns it on. */
  states?: boolean | InteractionStateOptions
}
/** Playwright tests for every route at every width: layout invariants, axe, focus indicators when `focus` is set, and hover, press and disabled states when `states` is set. */
export declare function defineUiChecks(test: UiTest, expect: UiExpect, config: UiChecksConfig): void
