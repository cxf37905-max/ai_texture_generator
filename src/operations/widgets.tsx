import type { Row } from './report';
import type { ReactNode } from 'react';
export function Metrics({ values }: { values: Record<string, ReactNode> }) {
  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {Object.entries(values).map(([k, v]) => (
        <div key={k} className="rounded-xl border bg-card px-5 py-4">
          <dt className="text-muted-foreground text-sm">{k}</dt>
          <dd className="mt-2 font-semibold text-xl tabular-nums tracking-tight break-words">
            {v ?? 0}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Panel({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border bg-card p-5">
      <h2 className="mb-4 font-semibold">{title}</h2>
      {children}
    </section>
  );
}
export function Table({
  heads,
  rows,
}: {
  heads: string[];
  rows: ReactNode[][];
}) {
  if (!rows.length)
    return (
      <p className="py-7 text-center text-sm text-muted-foreground">
        所选时段暂无记录
      </p>
    );
  return (
    <div className="max-h-96 overflow-auto">
      <table className="w-full whitespace-nowrap text-right text-sm tabular-nums">
        <thead className="sticky top-0 bg-card text-muted-foreground">
          <tr>
            {heads.map((h) => (
              <th className="p-2 font-medium first:text-left" key={h}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={String(row[0]) + i} className="border-t hover:bg-muted/50">
              {row.map((v, j) => (
                <td className="p-3 first:text-left" key={heads[j]}>
                  {v ?? 0}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Trend({
  days,
  field,
  title,
  divisor = 1,
}: {
  days: Row[];
  field: string;
  title: string;
  divisor?: number;
}) {
  const values = days.map((d) => Number(d[field] ?? 0) / divisor);
  const peak = Math.max(0, ...values);
  return (
    <Panel title={title}>
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>峰值 {peak}</span>
        <span>{days.length} 天</span>
      </div>
      <div className="mt-2 flex h-36 items-end justify-center gap-px border-b bg-[linear-gradient(to_top,var(--border)_1px,transparent_1px)] bg-[length:100%_33%]">
        {days.map((d, i) => (
          <div
            key={d.day}
            className="max-w-14 flex-1 rounded-t-sm bg-primary/80 hover:bg-primary"
            title={d.day + ' · ' + values[i]}
            style={{
              height: Math.max(1, (100 * values[i]) / (peak || 1)) + '%',
            }}
          />
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>{days[0]?.day}</span>
        <span>{days.at(-1)?.day}</span>
      </div>
    </Panel>
  );
}
