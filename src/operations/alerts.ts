import { websiteConfig } from '@/config/website';
import defaultMessages from '../../messages/en.json';
import { getDb } from '@/db';
import { operatingEvent } from '@/db/operations.schema';

export function feishuEnabled() {
  return (
    websiteConfig.notification?.enable &&
    websiteConfig.notification.provider === 'feishu' &&
    !!process.env.FEISHU_WEBHOOK_URL
  );
}
export async function message(text: string) {
  if (!feishuEnabled()) return;
  try {
    const res = await fetch(process.env.FEISHU_WEBHOOK_URL!, {
      method: 'POST',
      signal: AbortSignal.timeout(3500),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        msg_type: 'text',
        content: { text: defaultMessages.Metadata.name + ' ｜ ' + text },
      }),
    });
    const body = await res.json();
    if (!res.ok || (body.code ?? body.StatusCode) !== 0)
      throw new Error('飞书未确认接收');
  } catch {
    console.error('飞书通知发送失败，请检查机器人设置及网络');
  }
}
export async function alertOnce(reason: string) {
  try {
    const db = await getDb();
    const rows = await db
      .insert(operatingEvent)
      .values({
        kind: 'alert',
        label: reason,
        id: 'alert:' + reason + ':' + Math.floor(Date.now() / 900000),
      })
      .onConflictDoNothing()
      .returning({ id: operatingEvent.id });
    if (!rows.length) return;
  } catch {
    console.error('告警去重暂不可用');
  }
  await message('需要检查\n' + reason);
}
