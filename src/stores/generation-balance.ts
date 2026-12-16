import { create } from 'zustand';

interface BalancePreview {
  remaining: number;
  pending: ReadonlySet<string>;
}

// 只覆盖导航栏显示，余额校验和实际扣款仍使用服务端数据。
export const useGenerationBalance = create<Record<string, BalancePreview>>(
  () => ({})
);

export function previewGenerationCharge(
  owner: string,
  id: string,
  balance: number,
  cost: number
) {
  const current = useGenerationBalance.getState()[owner];
  const pending = new Set(current?.pending);
  pending.add(id);
  useGenerationBalance.setState({
    [owner]: { remaining: (current?.remaining ?? balance) - cost, pending },
  });

  return async (rejected: boolean, refresh: () => Promise<void>) => {
    const latest = useGenerationBalance.getState()[owner];
    if (!latest?.pending.has(id)) return;
    const outstanding = new Set(latest.pending);
    outstanding.delete(id);
    const next = {
      remaining: latest.remaining + (rejected ? cost : 0),
      pending: outstanding,
    };
    useGenerationBalance.setState({ [owner]: next });
    if (outstanding.size) return;

    // 刷新期间可能又点了生成，旧请求不能清掉新一笔的预扣。
    try {
      await refresh();
    } finally {
      const state = useGenerationBalance.getState();
      if (state[owner] === next) {
        const updated = { ...state };
        delete updated[owner];
        useGenerationBalance.setState(updated, true);
      }
    }
  };
}
