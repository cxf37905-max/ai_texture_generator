import { reconcile } from '../src/operations/billing';
import { message } from '../src/operations/alerts';
async function main() {
  if (!(await reconcile(true))) {
    await message(
      '经营账单查询失败，请检查账单读取权限。支付和积分任务不受影响。'
    );
    process.exit(1);
  }
  process.exit(0);
}
main();
