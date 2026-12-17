/**
 * Credit distribution script for GitHub Actions or cron.
 * Checks if credits module is enabled, then runs distributeCreditsToAllUsers directly
 * (no API call) to avoid timeout with large user counts.
 */
import { message } from '@/operations/alerts';
import { sendCreditDistributionNotification } from '@/notification';
import { websiteConfig } from '@/config/website';
import { distributeCreditsToAllUsers } from '../src/credits/distribute';

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('缺少 DATABASE_URL，积分任务未执行');
  }

  console.log('DATABASE_URL is configured.');
  console.log('>>> Credit distribution script start');
  try {
    const result = await distributeCreditsToAllUsers();
    console.log(
      `<<< Credit distribution done. users: ${result.usersCount}, processed: ${result.processedCount}, errors: ${result.errorCount}`
    );
    const notification = websiteConfig.notification;
    const notificationUrl =
      notification?.provider === 'feishu'
        ? process.env.FEISHU_WEBHOOK_URL
        : process.env.DISCORD_WEBHOOK_URL;
    if (notification?.enable && !notificationUrl) {
      console.warn('结果通知地址未配置，本次只记录任务日志。');
    } else {
      await sendCreditDistributionNotification(result);
    }
    if (result.errorCount > 0) process.exit(1);
    process.exit(0);
  } catch (error) {
    await message('积分定时任务异常中断，请检查运行日志。');
    console.error('Credit distribution failed:', error);
    process.exit(1);
  }
}

main();
