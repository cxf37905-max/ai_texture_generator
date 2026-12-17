import type {
  NotificationProvider,
  SendCreditDistributionNotificationParams,
  SendPaymentNotificationParams,
} from '../types';
import { message } from '@/operations/alerts';

export class FeishuProvider implements NotificationProvider {
  constructor() {
    const webhookUrl = process.env.FEISHU_WEBHOOK_URL;
    if (!webhookUrl) throw new Error('FEISHU_WEBHOOK_URL is required.');
  }

  getProviderName(): string {
    return 'feishu';
  }

  async sendPaymentNotification(
    params: SendPaymentNotificationParams
  ): Promise<void> {
    await message('付款成功\n金额　$' + params.amount.toFixed(2));
  }

  async sendCreditDistributionNotification(
    params: SendCreditDistributionNotificationParams
  ): Promise<void> {
    if (params.errorCount > 0)
      await message(
        '积分发放异常\n涉及 ' +
          params.errorCount +
          ' 条错误记录，请查看积分任务日志。'
      );
  }
}
