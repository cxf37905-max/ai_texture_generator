import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { paymentPriceIds } from '@/config/payment-prices';

describe('支付产品配置与每日任务保持一致', () => {
  it('五家支付商都声明相同的套餐、周期和积分包配置位置', () => {
    const groups = Object.values(paymentPriceIds);
    expect(groups).toHaveLength(5);
    const expected = Object.keys(groups[0]).sort();
    for (const group of groups)
      expect(Object.keys(group).sort()).toEqual(expected);
  });

  it('每个公开产品编号都有环境示例，并传给现有 GitHub 积分任务', () => {
    const registry = readFileSync(
      join(process.cwd(), 'src/config/payment-prices.ts'),
      'utf8'
    );
    const example = readFileSync(join(process.cwd(), 'env.example'), 'utf8');
    const workflow = readFileSync(
      join(process.cwd(), '.github/workflows/distribute-credits.yml'),
      'utf8'
    );
    const variables = [
      ...new Set(
        [...registry.matchAll(/process\.env\.(NEXT_PUBLIC_[A-Z0-9_]+)/g)].map(
          (match) => match[1]
        )
      ),
    ];
    expect(variables).toHaveLength(65);
    for (const variable of [...variables, 'NEXT_PUBLIC_PAYMENT_PROVIDER']) {
      expect(example).toContain(`${variable}=`);
      expect(workflow).toContain(`${variable}: \u0024{{ vars.${variable} }}`);
    }
    expect(workflow).toContain("cron: '10 0 * * *'");
    expect(workflow).toContain("node-version: '24'");
  });
});
