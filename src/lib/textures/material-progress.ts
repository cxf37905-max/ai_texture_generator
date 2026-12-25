export type MaterialProgress = (percent: number | null) => void;
export type FileProgress = (
  loaded: number,
  total: number,
  done?: boolean
) => void;

// Each retry replaces its own counters. Never count the same bytes twice.
export function materialProgress(count: number, report?: MaterialProgress) {
  const files = Array.from({ length: count }, () => ({
    loaded: 0,
    total: 0,
    done: false,
  }));
  return files.map(
    (file): FileProgress =>
      (loaded, total, done = false) => {
        file.loaded = loaded;
        file.total = done ? loaded : total;
        file.done = done;
        if (!report) return;
        let received = 0;
        let expected = 0;
        for (const entry of files) {
          if (
            !Number.isSafeInteger(entry.total) ||
            entry.total <= 0 ||
            entry.loaded > entry.total
          ) {
            report(null);
            return;
          }
          received += entry.loaded;
          expected += entry.total;
        }
        report(
          files.every((entry) => entry.done)
            ? 100
            : Math.min(99, Math.floor((100 * received) / expected))
        );
      }
  );
}
