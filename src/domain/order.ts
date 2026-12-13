/** Exercise order helpers (pure, unit tested). */

/** Exercise ids as move blocks: a superset is one block. */
export function toBlocks(order: string[], sidOf: (id: string) => string | null): string[][] {
  const blocks: string[][] = [];
  for (const rid of order) {
    const last = blocks[blocks.length - 1];
    const sid = sidOf(rid);
    if (last && sid && sidOf(last[last.length - 1]) === sid) last.push(rid); else blocks.push([rid]);
  }
  return blocks;
}

/**
 * Moves exercise `id` by `shift` places in the strip: inside its superset when the
 * new place is still inside it, else the whole block (superset or single) moves.
 */
export function shiftExercise(order: string[], id: string, shift: number, sidOf: (id: string) => string | null): string[] {
  if (!shift) return order;
  const blocks = toBlocks(order, sidOf);
  const bi = blocks.findIndex((b) => b.includes(id));
  const block = blocks[bi];
  const from = order.indexOf(id);
  const to = Math.max(0, Math.min(order.length - 1, from + shift));
  const start = order.indexOf(block[0]);
  if (block.length > 1 && to >= start && to < start + block.length) {
    const inner = block.filter((x) => x !== id);
    inner.splice(to - start, 0, id);
    return blocks.map((b, i) => (i === bi ? inner : b)).flat();
  }
  const tb = blocks.findIndex((b) => b.includes(order[to]));
  if (tb === bi) return order;
  const rest = blocks.filter((_, i) => i !== bi);
  const at = rest.indexOf(blocks[tb]) + (shift > 0 ? 1 : 0);
  rest.splice(at, 0, block);
  return rest.flat();
}

