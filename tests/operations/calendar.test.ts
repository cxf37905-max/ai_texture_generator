import { describe, it, expect } from 'vitest';
import {
  beijingDay,
  reportPeriod,
  channel,
} from '../../src/operations/calendar';
import { money } from '../../src/operations/money';

describe('北京时间经营统计', () => {
  it('北京时间午夜切换日期', () => {
    expect(beijingDay(new Date('2026-12-16T15:59:59Z'))).toBe('2026-12-16');
    expect(beijingDay(new Date('2026-12-16T16:00:00Z'))).toBe('2026-12-17');
  });
  it('连续区间没有重叠且比较周期等长', () => {
    const r = reportPeriod('2026-12-01', '2026-12-07', new Date('2026-12-17'));
    expect(r.since).toBe('2026-11-30T16:00:00.000Z');
    expect(r.until).toBe('2026-12-07T16:00:00.000Z');
    expect(Date.parse(r.since) - Date.parse(r.previous)).toBe(7 * 86400000);
  });
  it('无效日期回退到当天', () => {
    expect(
      reportPeriod('2026-02-30', '2026-02-30', new Date('2026-12-17')).start
    ).toBe('2026-12-17');
  });
  it('不把来源未知归为搜索引擎', () => {
    expect(channel('')).toBe('直接或未知');
    expect(channel('www.google.com')).toBe('google');
  });
  it('不同币种使用不同最小单位', () => {
    expect(money(990, 'USD')).toContain('9.90');
    expect(money(990, 'JPY')).toContain('990');
  });
});
