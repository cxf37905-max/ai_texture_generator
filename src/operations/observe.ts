import { after } from 'next/server';
import { alertOnce } from './alerts';
// 告警失败不改变原请求结果。
export function observe(work: () => Promise<void>) {
  const run = async () => {
    try {
      await work();
    } catch {
      console.error('经营统计记录失败');
      await alertOnce('经营数据写入失败，请检查数据库并核对订单。');
    }
  };
  try {
    after(run);
  } catch {
    console.error('当前请求无法安排后台统计');
  }
}
export function warn(reason: string) {
  observe(() => alertOnce(reason));
}
