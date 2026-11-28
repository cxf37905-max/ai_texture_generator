import { websiteConfig } from '@/config/website';
import { getDb } from '@/db';
import { payment } from '@/db/schema';
import { findPlanByPriceId } from '@/lib/price-plan';
import { and, eq, inArray, sql } from 'drizzle-orm';

async function verifyCreditDistribution() {
  if (!process.env.DATABASE_URL) throw new Error('缺少 DATABASE_URL');
  if (!websiteConfig.payment.provider) throw new Error('未配置支付商');

  const plans = Object.values(websiteConfig.price.plans);
  const paidPlans = plans.filter(
    (plan) => !plan.isFree && plan.prices.some((price) => !price.disabled)
  );
  if (
    paidPlans.some((plan) =>
      plan.prices.some((price) => !price.disabled && !price.priceId)
    )
  )
    throw new Error('存在未配置产品编号的付费套餐');

  const db = await getDb();
  const summary = await db.transaction(async (tx) => {
    // 数据库强制只读，验证过程不能发放或清理积分。
    await tx.execute(sql`set transaction read only`);
    await tx.execute(sql`select 1`);
    const records = await tx
      .select({ priceId: payment.priceId })
      .from(payment)
      .where(
        and(
          eq(payment.paid, true),
          inArray(payment.status, ['active', 'trialing', 'completed'])
        )
      );
    const unknown = records.filter(
      (record) => !findPlanByPriceId(record.priceId)
    );
    if (unknown.length)
      throw new Error(`有 ${unknown.length} 条有效付款无法匹配套餐`);
    return {
      databaseConnected: true,
      paymentProvider: websiteConfig.payment.provider,
      paidPlanCount: paidPlans.length,
      recognizedPaymentCount: records.length,
      freeMonthlyCreditsEnabled: plans.some(
        (plan) => plan.isFree && plan.credits?.enable
      ),
      registerGiftEnabled: websiteConfig.credits.registerGiftCredits.enable,
    };
  });
  console.log('积分任务只读验证通过：', JSON.stringify(summary));
  console.log('未调用积分发放、过期清理或结果通知。');
}

verifyCreditDistribution().then(
  () => process.exit(0),
  (error) => {
    console.error(
      '积分任务只读验证失败：',
      error instanceof Error ? error.message : '未知错误'
    );
    process.exit(1);
  }
);
