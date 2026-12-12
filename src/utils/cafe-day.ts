const indiaOffsetMs = (5 * 60 + 30) * 60_000;

export function cafeDayBounds(now = new Date()) {
  const date = new Date(now.getTime() + indiaOffsetMs).toISOString().slice(0, 10);
  const start = new Date(`${date}T00:00:00+05:30`);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}
