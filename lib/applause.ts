// The batch size limits one write, not a continuous press.
export const HEART_BATCH = 100;
export const DAILY_HEARTS = 1_000_000;
export type Tally = {
  total: number;
  day: number;
  recent: { tag: string; count: number; batches: string[] }[];
};

export function addHearts(
  previous: Tally | undefined,
  tag: string,
  batch: string,
  amount: number,
  day: number,
): Tally {
  const recent = previous?.day === day ? previous.recent : [];
  const visitor = recent.find((entry) => entry.tag === tag);
  const accepted = Math.min(amount, DAILY_HEARTS - (visitor?.count ?? 0));
  if (previous && (accepted <= 0 || visitor?.batches.includes(batch)))
    return previous;
  return {
    total: (previous?.total ?? 0) + accepted,
    day,
    recent: [
      {
        tag,
        count: (visitor?.count ?? 0) + accepted,
        batches: [batch, ...(visitor?.batches ?? [])].slice(0, 8),
      },
      ...recent.filter((entry) => entry !== visitor),
    ].slice(0, 128),
  };
}
