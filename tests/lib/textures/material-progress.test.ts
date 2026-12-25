import { expect, it } from 'vitest';
import { materialProgress } from '@/lib/textures/material-progress';

it('按字节加权，所有文件完成才显示 100%', () => {
  const values: (number | null)[] = [];
  const [small, large] = materialProgress(2, (value) => values.push(value));
  small(10, 10, true);
  large(0, 90);
  large(40, 90);
  large(90, 90);
  large(90, 90, true);
  expect(values).toEqual([null, 10, 50, 99, 100]);
});

it('重试不累加失败的字节，缺少总量或长度不符时不猜进度', () => {
  const values: (number | null)[] = [];
  const [update] = materialProgress(1, (value) => values.push(value));
  update(60, 100);
  update(0, 0);
  update(5, 100);
  update(105, 100);
  update(105, 0, true);
  expect(values).toEqual([60, null, 5, null, 100]);
});
