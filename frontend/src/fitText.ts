/** The biggest size that fits, tried from the biggest down. If none fits, the smallest. */
export function biggestThatFits(most: number, least: number, fits: (size: number) => boolean): number {
  for (let size = most; size > least; size -= 1) if (fits(size)) return size;
  return least;
}
