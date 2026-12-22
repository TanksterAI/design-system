// What test/brand.test.ts checks in a logo file, as functions of the file's own text or bytes, so the same test can
// plant a fault in a real file and see it reported. The SVGs are generated: no text nodes besides one <style> rule, and
// no ">" inside an attribute.

interface Node {
  tag: string;
  attrs: string;
  kids: Node[];
}

function parse(svg: string): Node {
  const root: Node = { tag: "", attrs: "", kids: [] };
  const stack = [root];
  for (const [, close, tag, attrs, leaf] of svg.matchAll(/<(\/?)([\w-]+)([^>]*?)(\/?)>/g)) {
    if (close) {
      const open = stack.pop();
      if (open?.tag !== tag) throw new Error(`</${tag}> closes <${open?.tag}>`);
      continue;
    }
    const node: Node = { tag, attrs, kids: [] };
    stack[stack.length - 1].kids.push(node);
    if (!leaf) stack.push(node);
  }
  if (stack.length !== 1 || root.kids.length !== 1) throw new Error("not one well-formed element");
  return root.kids[0];
}

const attr = (node: Node, name: string): string | undefined => new RegExp(`\\s${name}="([^"]*)"`).exec(node.attrs)?.[1];
const all = (node: Node): Node[] => [node, ...node.kids.flatMap(all)];
const moves = (node: Node): boolean => all(node).some((n) => n.tag.startsWith("animate"));
const refs = (node: Node): string[] => all(node).flatMap((n) => Array.from(n.attrs.matchAll(/(?:href="|url\()#([^")]+)/g), (m) => m[1]));

/** What still moves, or is lost, when the reduced-motion rule hides every .mo layer and shows .st. */
export function reducedMotionFaults(svg: string): string[] {
  const root = parse(svg);
  const shown = root.kids.filter((k) => !["defs", "style"].includes(k.tag) && attr(k, "class") !== "mo");
  const faults = shown.filter(moves).map((k) => `<${k.tag} class="${attr(k, "class") ?? ""}"> moves and is not hidden`);
  if (!shown.some((k) => all(k).some((n) => ["path", "use", "rect"].includes(n.tag)))) faults.push("nothing is left to show");
  const defs = new Map(root.kids.filter((k) => k.tag === "defs").flatMap((d) => d.kids.map((k) => [attr(k, "id"), k] as const)));
  const todo = shown.flatMap(refs);
  const seen = new Set<string>();
  for (let id = todo.pop(); id !== undefined; id = todo.pop()) {
    if (seen.has(id)) continue;
    seen.add(id);
    const node = defs.get(id);
    if (!node) faults.push(`#${id} is not there`);
    else if (moves(node)) faults.push(`#${id} moves, and a part that stays uses it`);
    else todo.push(...refs(node));
  }
  return faults;
}

const LANDING = 0.5; // seconds: the arrival's strike, the first full one in every file

/** When an animation starts, in seconds. Only a plain number of seconds is understood; anything else is refused, not read as 0. */
function begins(node: Node): number {
  const begin = attr(node, "begin") ?? "0s";
  if (!/^\d+(\.\d+)?s$/.test(begin)) throw new Error(`begin="${begin}" is not a plain number of seconds`);
  return Number.parseFloat(begin);
}

/** The moment each strike starts. The effects of one strike follow each other within 0.4 s; the strikes are further apart. */
export function strikes(svg: string): number[] {
  const starts: number[] = [];
  for (const node of all(parse(svg))) {
    if (attr(node, "opacity") !== "0") continue;
    const fade = node.kids.find((k) => k.tag === "animate" && attr(k, "attributeName") === "opacity");
    if (!fade) continue;
    const dur = Number.parseFloat(attr(fade, "dur") ?? "");
    const times = (attr(fade, "keyTimes") ?? "").split(";").map((t) => Number(t) * dur);
    const lit = (attr(fade, "values") ?? "").split(";").flatMap((v, i) => (Number(v) > 0 ? [i] : []));
    // The logo itself, which stays lit to the end, is no strike.
    if (lit.length && times[Math.min(times.length - 1, lit[lit.length - 1] + 1)] < dur) starts.push(begins(fade) + times[Math.max(0, lit[0] - 1)]);
  }
  starts.sort((a, b) => a - b);
  return [LANDING, ...starts.filter((t, i) => i > 0 && t > LANDING && t - starts[i - 1] > 0.4)];
}

/** The shortest time between two strikes, the restart of a repeating file included. */
export function closestStrikes(svg: string): number {
  const at = strikes(svg);
  const dur = Number(/\sdur="([\d.]+)s"/.exec(svg)?.[1]);
  return Math.min(...[...at.slice(1), dur + LANDING].map((t, i) => t - at[i]));
}

/** The width and height a PNG says it has. */
export function pngSize(data: Buffer): string {
  if (data.subarray(0, 8).toString("latin1") !== "\x89PNG\r\n\x1a\n" || data.subarray(12, 16).toString("latin1") !== "IHDR") return "not a PNG";
  return `${data.readUInt32BE(16)}x${data.readUInt32BE(20)}`;
}

/** The PNGs an .ico holds, each under the size its entry gives. */
export function icoPictures(data: Buffer): { size: string; png: Buffer }[] {
  if (data.length < 6 || data.readUInt32LE(0) !== 0x00010000) return [];
  return Array.from({ length: data.readUInt16LE(4) }, (_, i) => {
    const e = 6 + 16 * i;
    const at = data.readUInt32LE(e + 12);
    return { size: `${data[e] || 256}x${data[e + 1] || 256}`, png: data.subarray(at, at + data.readUInt32LE(e + 8)) };
  });
}

/** Whether a GIF plays once: it has no loop extension. */
export const gifPlaysOnce = (data: Buffer): boolean => data.subarray(0, 6).toString("latin1") === "GIF89a" && !data.includes("NETSCAPE2.0");
