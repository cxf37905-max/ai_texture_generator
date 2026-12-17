import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { findConfiguredPriceById } from '@/lib/price-plan';
import { getSession } from '@/lib/server';
import { websiteConfig } from '@/config/website';
import { defaultMessages } from '@/i18n/messages';
import { notFound } from 'next/navigation';
import { report, type Row } from '@/operations/report';
import { beijingDay } from '@/operations/calendar';
import { money } from '@/operations/money';
import { Metrics, Panel, Table, Trend } from '@/operations/widgets';
import { syncBills } from '@/operations/sync-action';

const creditNames: Record<string, string> = {
  MONTHLY_REFRESH: '月度发放',
  REGISTER_GIFT: '注册赠送',
  PURCHASE_PACKAGE: '购买积分',
  SUBSCRIPTION_RENEWAL: '订阅发放',
  LIFETIME_MONTHLY: '永久套餐月度发放',
  USAGE: '使用',
  EXPIRE: '过期',
  REFUND: '退款收回',
  RESTORE: '生成失败返还',
};
const sum = (rows: Row[], key: string) =>
  rows.reduce((n, r) => n + Number(r[key] ?? 0), 0);
const percent = (a: unknown, b: unknown) =>
  Number(b) ? ((100 * Number(a)) / Number(b)).toFixed(1) + '%' : '—';
const usd = (v: number) => '$' + v.toFixed(2);
const ago = (n: number) => beijingDay(new Date(Date.now() - n * 86400000));
const region = new Intl.DisplayNames(['zh'], { type: 'region' });
export const metadata = {
  title: '经营看板',
  robots: { index: false, follow: false },
};
export default async function Operations({
  searchParams,
}: {
  searchParams: Promise<{
    from?: string;
    to?: string;
    tab?: string;
    sync?: string;
  }>;
}) {
  const session = await getSession();
  if (session?.user.role !== 'admin') notFound();
  const q = await searchParams;
  const {
    period,
    accounts: a,
    days,
    features,
    credits,
    traffic,
    income,
    alerts,
    plans,
    cohorts,
    visitors,
  } = await report(q.from ?? ago(6), q.to, q.tab);
  const tabs = [
    '概览',
    '流量',
    '用户',
    '收入',
    '功能',
    ...(websiteConfig.credits.enableCredits ? ['积分'] : []),
  ];
  const tab = tabs.find((v) => v === q.tab) ?? tabs[0];
  const href = (tab: string, from = period.start, to = period.end) =>
    '?' + new URLSearchParams({ tab, from, to });
  const missing = sum(features, 'missing'),
    unchecked = sum(income, 'unchecked');
  const gross = sum(days, 'revenue') / 100,
    refund = sum(days, 'refunds') / 100,
    fees = sum(days, 'fees') / 100,
    cost = sum(features, 'cost') / 1e6;
  const button =
    'inline-flex items-center rounded-lg border px-3 py-2 text-sm hover:bg-accent';
  const periods = [
    ['今天', ago(0), ago(0)],
    ['昨天', ago(1), ago(1)],
    ['近7天', ago(6), ago(0)],
    ['近30天', ago(29), ago(0)],
    ['本月', ago(0).slice(0, 8) + '01', ago(0)],
  ];
  const recurring =
    plans
      .map((r) => {
        const price = findConfiguredPriceById(String(r.price_id));
        return price?.currency === 'USD'
          ? (price.amount * Number(r.seats)) /
              (price.interval === 'year' ? 12 : 1)
          : NaN;
      })
      .reduce((a, b) => a + b, 0) / 100;
  const delta = (current: unknown, prev: unknown) =>
    Number(prev)
      ? (((Number(current) - Number(prev)) * 100) / Number(prev)).toFixed(1) +
        '%'
      : '—';
  const usdOnly = income.every((r) => r.currency === 'USD');
  const finance = {
    '收款 · 美元': usd(gross),
    '退款 · 美元': usd(refund),
    已核支付手续费: unchecked ? '待核对 ' + unchecked + ' 笔' : usd(fees),
    已核生成成本: missing ? '待核对 ' + missing + ' 笔' : usd(cost),
  };
  return (
    <>
      <DashboardHeader
        breadcrumbs={[
          { label: '管理后台' },
          { label: '经营看板', isCurrentPage: true },
        ]}
      />
      <main className="mx-auto grid w-full max-w-[1500px] min-w-0 gap-5 p-4 md:p-7">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-primary text-xs tracking-widest">
              {defaultMessages.Metadata.name}
            </p>
            <h1 className="mt-1 text-2xl font-semibold">经营看板</h1>
          </div>
          <span className="text-muted-foreground text-sm">
            北京时间 · {period.start} 至 {period.end}
          </span>
        </header>
        <form className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="tab" value={tab} />
          {periods.map(([name, s, e]) => (
            <a
              key={name}
              className={
                period.start === s && period.end === e
                  ? 'rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground'
                  : button
              }
              href={href(tab, s, e)}
            >
              {name}
            </a>
          ))}
          <input
            aria-label="开始日期"
            className={button}
            type="date"
            name="from"
            max={ago(0)}
            defaultValue={period.start}
          />
          至
          <input
            aria-label="结束日期"
            className={button}
            type="date"
            name="to"
            max={ago(0)}
            defaultValue={period.end}
          />
          <button type="submit" className={button}>
            查询
          </button>
        </form>
        <nav className="flex flex-wrap gap-5 border-b">
          {tabs.map((t) => (
            <a
              key={t}
              href={href(t)}
              aria-current={t === tab ? 'page' : undefined}
              className={
                'border-b-2 px-2 pb-3 font-medium ' +
                (t === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground')
              }
            >
              {t}
            </a>
          ))}
        </nav>
        {tab === '概览' && (
          <>
            <Metrics
              values={{
                独立访客: a.visits,
                新增注册: a.registered,
                首次付款用户: a.newbuyers,
                当前有效订阅人数: a.active,
                ...finance,
              }}
            />
            <p className="text-muted-foreground text-xs">
              较前一等长时段　访客 {delta(a.visits, a.priorvisits)}　注册{' '}
              {delta(a.registered, a.priorregistered)}　首次付款{' '}
              {delta(a.newbuyers, a.priorbuyers)}
            </p>
            <div className="grid gap-4 lg:grid-cols-2">
              <Trend title="每日访客" days={days} field="visits" />
              <Trend
                title="每日收款 · 美元"
                days={days}
                field="revenue"
                divisor={100}
              />
            </div>
            <Panel title="各环节人数 · 同期独立统计">
              <Metrics
                values={{
                  免费操作访客: a.freeusers,
                  生成用户: a.creators,
                  打开套餐弹窗: a.offers,
                  前往收银台: a.checkout,
                  付款用户: a.buyers,
                  当前处理中任务: a.pending,
                }}
              />
            </Panel>
            <Panel title="最近异常 · 同类每 15 分钟合并">
              <Table
                heads={['时间', '需要检查']}
                rows={alerts.map((r) => [r.at, r.label])}
              />
            </Panel>
          </>
        )}
        {tab === '流量' && (
          <>
            <Metrics
              values={{
                独立访客: a.visits,
                回访访客: a.returning_users,
                首次到访: Number(a.visits) - Number(a.returning_users),
                前往收银台: a.checkout,
              }}
            />
            <p>
              按浏览器去重。归因仅统计能关联到本期访客的账号，地区来自访问网络。
            </p>
            {['来源', '地区', '设备', '系统', '入口'].map((k) => (
              <Panel title={k} key={k}>
                <Table
                  heads={[
                    k,
                    '访客',
                    '注册',
                    '付费人数',
                    '付费访客占比',
                    '收款 · 美元',
                  ]}
                  rows={traffic
                    .filter((r) => r.k === k)
                    .map((r) => [
                      k === '地区' && /^[A-Z]{2}$/.test(String(r.dim))
                        ? region.of(String(r.dim))
                        : r.dim,
                      r.visits,
                      r.registered,
                      r.buyers,
                      percent(r.paying_visitors, r.visits),
                      usd(Number(r.revenue) / 100),
                    ])}
                />
              </Panel>
            ))}
          </>
        )}
        {tab === '用户' && (
          <>
            <Metrics
              values={{
                累计用户: a.users,
                新增注册: a.registered,
                使用生成服务: a.creators,
                累计已记录付费用户: a.everpaid,
                有效订阅人数: a.active,
                已关闭续费仍有效: a.stopping,
                取消事件: a.cancellations,
                首次付款用户: a.newbuyers,
              }}
            />
            <Trend days={days} field="registered" title="每日注册" />
            <Panel title="本期首次到访 · 只计已满观察期的浏览器">
              <Table
                heads={['首次访问后', '独立访客', '注册率', '首次付费率']}
                rows={visitors.map((r) => [
                  r.n + ' 天',
                  r.eligible,
                  percent(r.registered, r.eligible),
                  percent(r.converted, r.eligible),
                ])}
              />
            </Panel>
            <Panel title="本期注册用户 · 仅统计观察期已结束的账号">
              <Table
                heads={[
                  '观察期',
                  '符合人数',
                  '当天再次使用生成服务',
                  '期间付费转化',
                ]}
                rows={cohorts.map((r) => [
                  r.n + ' 天',
                  r.eligible,
                  percent(r.retained, r.eligible),
                  percent(r.converted, r.eligible),
                ])}
              />
            </Panel>
          </>
        )}
        {tab === '收入' && (
          <>
            <Metrics
              values={{
                ...finance,
                已记录收支差额:
                  !usdOnly || missing || unchecked
                    ? '待核对'
                    : usd(gross - refund - fees - cost),
              }}
            />
            <Metrics
              values={{
                预计月订阅收入: Number.isFinite(recurring)
                  ? usd(recurring)
                  : '待核对',
                预计年订阅收入: Number.isFinite(recurring)
                  ? usd(recurring * 12)
                  : '待核对',
                已记录续费: sum(income, 'renewals'),
                退款金额占收款比例: percent(refund, gross),
              }}
            />
            <p className="text-muted-foreground text-xs">
              预计订阅收入按当前仍开启续费的有效订阅和当前标价折算，未扣折扣和税费。
            </p>
            <Panel title="套餐收款与退款">
              <Table
                heads={[
                  '套餐',
                  '订单',
                  '付款人数',
                  '收款',
                  '退款',
                  '已核手续费',
                ]}
                rows={income.map((r) => [
                  r.label,
                  r.orders,
                  r.buyers,
                  ...['revenue', 'refunds', 'fees'].map((k) =>
                    money(Number(r[k]), String(r.currency))
                  ),
                ])}
              />
            </Panel>
            <form action={syncBills}>
              <button type="submit" className={button}>
                核对近 30 天账单
              </button>{' '}
              {q.sync === 'ok'
                ? '查询完成，未匹配费用仍列为待核对'
                : q.sync === 'error'
                  ? '部分账单查询失败，请检查读取权限'
                  : ''}
            </form>
            <p>
              仅统计接入后已确认的交易。收支差额按收款与任务创建日计算，不含固定开支、税务调整及未来服务成本。其他币种独立列示。
            </p>
          </>
        )}
        {tab === '功能' && (
          <>
            <Metrics
              values={{
                免费功能操作: a.free,
                生成任务: sum(features, 'total'),
                当前处理中: a.pending,
                已核成本: usd(cost),
              }}
            />
            <Panel title="按任务创建时间 · 成功率仅计算已结束任务">
              <Table
                heads={[
                  '功能',
                  '用户',
                  '次数',
                  '成功率',
                  '进行中',
                  '失败',
                  '平均耗时',
                  '积分',
                  '已核成本',
                  '待核',
                ]}
                rows={features.map((r) => [
                  r.feature,
                  r.users,
                  r.total,
                  percent(r.done, Number(r.done) + Number(r.failed)),
                  r.pending,
                  r.failed,
                  r.seconds == null ? '—' : r.seconds + ' 秒',
                  r.spent,
                  usd(Number(r.cost) / 1e6),
                  r.missing,
                ])}
              />
            </Panel>
          </>
        )}
        {tab === '积分' && (
          <>
            <Metrics
              values={{
                当前全站余额: a.balance,
                本期净变动: sum(credits, 'amount'),
                剩余积分预计成本:
                  missing || !sum(features, 'spent')
                    ? '样本不足'
                    : usd((Number(a.balance) * cost) / sum(features, 'spent')),
              }}
            />
            <p>按本期已核生成成本与消耗积分的比例估算。</p>
            <Panel title="积分流水">
              <Table
                heads={['原因', '涉及用户', '笔数', '净变动']}
                rows={credits.map((r) => [
                  creditNames[String(r.type)] ?? r.type,
                  r.users,
                  r.total,
                  r.amount,
                ])}
              />
            </Panel>
          </>
        )}
        <footer className="text-xs text-muted-foreground">
          访客受浏览器隐私设置影响。历史缺失的访问及交易不会推算补齐。自定义区间最多
          366 天。
        </footer>
      </main>
    </>
  );
}
