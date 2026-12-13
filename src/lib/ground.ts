/** Checks the numbers in a model's text against the facts it was given. */
const SCALE: Record<string, number> = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9, t: 1e12, trillion: 1e12 };
const NUM = /(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s?(thousand|million|billion|trillion|[KMBT])(?![A-Za-z]))?/gi;

function read(text: string) {
  return [...text.matchAll(NUM)].map((m) => {
    const digits = m[1].replace(/,/g, "");
    const scale = m[2] ? SCALE[m[2].toLowerCase()] : 1;
    return { shown: m[0], digits, scale, value: parseFloat(digits) * scale, step: 10 ** -(digits.split(".")[1]?.length ?? 0) * scale };
  });
}

/** Numbers in `text` that do not match any figure in `facts`, allowing for commas, rounding and words like "million". */
export function ungrounded(text: string, facts: unknown): string[] {
  const known: number[] = [];
  const walk = (v: unknown) => {
    if (typeof v === "number") known.push(Math.abs(v));
    else if (typeof v === "string") for (const n of read(v)) known.push(n.value);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(facts);
  const bad = new Set<string>();
  for (const n of read(text)) {
    if (n.digits.length < 3 && n.scale === 1) continue; // small counts, citation ids, "24-hour"
    const tolerance = n.step * (n.scale > 1 || n.step < 1 ? 0.5 : 1) + 1e-9;
    if (!known.some((k) => Math.abs(k - n.value) <= tolerance)) bad.add(n.shown);
  }
  return [...bad];
}
