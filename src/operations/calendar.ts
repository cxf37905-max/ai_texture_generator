const dayMs = 86400000;
export const beijingDay = (date = new Date()) =>
  new Date(date.getTime() + 8 * 3600000).toISOString().slice(0, 10);
export function reportPeriod(from?: string, to?: string, now = new Date()) {
  const today = beijingDay(now);
  const stamp = (d: string) => Date.parse(d + 'T00:00:00+08:00');
  const valid = (d?: string): d is string =>
    !!d &&
    /^20\d\d-\d\d-\d\d$/.test(d) &&
    Number.isFinite(stamp(d)) &&
    beijingDay(new Date(stamp(d))) === d &&
    d <= today;
  const end = valid(to) ? to : today;
  const start =
    valid(from) && from <= end && stamp(end) - stamp(from) < 366 * dayMs
      ? from
      : end;
  return {
    start,
    end,
    since: new Date(stamp(start)).toISOString(),
    until: new Date(stamp(end) + dayMs).toISOString(),
    previous: new Date(2 * stamp(start) - stamp(end) - dayMs).toISOString(),
  };
}
export function channel(host: string) {
  if (!host) return '直接或未知';
  return (
    [
      'google',
      'bing',
      'chatgpt',
      'claude',
      'gemini',
      'perplexity',
      'reddit',
      'youtube',
      'x',
      'facebook',
      'baidu',
    ].find((k) => host.split('.').includes(k)) ?? host
  );
}
