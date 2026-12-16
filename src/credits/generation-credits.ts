import { z } from 'zod';
import type { CreditDatabaseTransaction } from './credit-lock';
import { consumeCredits } from './credits';
import { refundFailedGeneration } from './consumption-reversal';

const generationCreditInput = z.object({
  userId: z.string().min(1),
  taskId: z.string().min(1),
});
const generationStatus = z.enum([
  'pending',
  'processing',
  'succeeded',
  'failed',
  'unknown',
]);

interface GenerationCreditInput {
  userId: string;
  taskId: string;
  description?: string;
  transaction?: CreditDatabaseTransaction;
}

/** 发起生成前调用。taskId 每个任务唯一，重试同一任务继续使用原编号。 */
export async function chargeGenerationCredits(
  input: GenerationCreditInput & { credits: number }
) {
  generationCreditInput.parse(input);
  return consumeCredits({
    userId: input.userId,
    amount: input.credits,
    description: input.description ?? `生成任务扣分：${input.taskId}`,
    idempotencyKey: `generation-charge:${input.taskId}`,
    transaction: input.transaction,
  });
}

/**
 * 服务端将平台状态转换后调用；网络异常或超时应传 unknown，继续查询原任务。
 * failed 只能表示已确认的最终失败；业务任务的失败状态和返还应在同一事务提交。
 * 本函数管理积分，不代替各服务商的进度查询，也不重新提交付费生成。
 */
export async function settleGenerationCredits(
  input: GenerationCreditInput & { status: z.infer<typeof generationStatus> }
) {
  generationCreditInput.parse(input);
  const status = generationStatus.parse(input.status);
  if (status !== 'failed') return false;
  return refundFailedGeneration({
    userId: input.userId,
    consumptionKey: `generation-charge:${input.taskId}`,
    description: input.description ?? `生成任务失败，撤销扣分：${input.taskId}`,
    transaction: input.transaction,
  });
}
