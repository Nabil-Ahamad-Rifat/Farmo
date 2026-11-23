import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getSession, isOwner } from '@/lib/auth/session';
import { db } from '@/lib/db';
import { addDaysIso, daysBetween, farmToday, monthBounds, shiftMonth } from '@farm/business-logic';
import { listCustomersWithBalances } from '@/lib/receivables';
import { listFeed, listSuppliersWithBalances } from '@/lib/payables';
import { loadFinanceData, summaryFor } from '@/lib/finance';
import { listWorkers } from '@/lib/payroll';
import { getDueSoon } from '@/lib/animals';
import DueSoonPanel from '@/components/animals/DueSoonPanel';
import { PaymentStatusPill, CustomerTypeBadge, tk, fmtDate } from '@/components/sales/shared';
import CollectButton from '@/components/sales/CollectButton';
import IncomeCostChart from '@/components/IncomeCostChart';
import { StatusBadge } from '@/components/animals/shared';
import { Card, CardHeader } from '@/components/ui/Card';
import { ButtonLink } from '@/components/ui/Button';
import { StatCard } from '@/components/ui/StatCard';
import { EmptyState } from '@/components/ui/Empty';
import { Users, Wheat, ArrowRight, ArrowDownRight, ArrowUpRight, TrendingUp, Banknote, HandCoins, Phone, Store, AlertTriangle, PawPrint, ShoppingCart, CalendarDays, Sprout, CheckCircle2, Minus } from 'lucide-react';

function PeriodChange({ current, previous }: { current: number; previous: number }) {
  const difference = current - previous;
  const Icon = difference > 0 ? ArrowUpRight : difference < 0 ? ArrowDownRight : Minus;
  const tone = difference > 0 ? 'text-emerald-700' : difference < 0 ? 'text-red-600' : 'text-slate-500';
  const amount = `${difference > 0 ? '+' : difference < 0 ? '−' : ''}${tk(Math.abs(difference))}`;

  return (
    <span className={`inline-flex items-center gap-0.5 whitespace-nowrap font-semibold ${tone}`} aria-label={`${amount} compared with the same days last month`} title="Compared with the same number of days last month">
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {amount}
      <span className="ml-0.5 font-normal text-slate-400">vs last month</span>
    </span>
  );
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  const { tenantId } = session;
  // Managers see the daily work and the dues, but not profit, cash or costs.
  const owner = isOwner(session.role);

  // Days and months on the farm's clock (Bangladesh), the same as every other screen.
  const now = new Date();
  const today = farmToday(now);
  const monthStart = today.slice(0, 8) + '01';
  const chartFrom = addDaysIso(today + 'T12:00:00Z', -29);

  const [
    workers,
    cowCount,
    activeCowsCount,
    feedBatches,
    recentSales,
    recentCows,
    customers,
    suppliers,
    animalsDue,
    money,
  ] = await Promise.all([
    listWorkers(tenantId, now),
    db.cow.count({ where: { tenantId } }),
    db.cow.count({ where: { tenantId, status: 'active' } }),
    // Stock left now: scheduled batches already have their daily use taken off
    listFeed(tenantId),
    db.sale.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    db.cow.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      take: 5,
    }),
    listCustomersWithBalances(tenantId),
    listSuppliersWithBalances(tenantId),
    // Vaccines, calvings and pregnancy checks coming up
    getDueSoon(tenantId, now),
    owner ? loadFinanceData(tenantId) : null,
  ]);

  // This month so far: the same numbers as the Revenue Portal.
  const month = money && summaryFor(money, monthStart, today, now);
  const previousMonth = (() => {
    if (!money) return null;
    const previousKey = shiftMonth(today.slice(0, 7), -1);
    const { start, end } = monthBounds(previousKey);
    const elapsedDays = daysBetween(monthStart, today).length;
    const lastDay = Math.min(elapsedDays, end.getUTCDate());
    const from = start.toISOString().slice(0, 10);
    const to = addDaysIso(from + 'T12:00:00Z', lastDay - 1);
    return summaryFor(money, from, to, now);
  })();
  const activeEmployeeCount = workers.filter((w) => w.status !== 'left').length;
  const totalRemainingFeed = feedBatches.reduce((acc, f) => acc + f.remainingQuantity, 0);
  const totalFeedValue = feedBatches.reduce((acc, f) => acc + f.remainingQuantity * f.unitPrice, 0);
  const owing = customers.filter((c) => c.totalDue > 0);
  const totalDue = owing.reduce((sum, c) => sum + c.totalDue, 0);
  const owedSuppliers = suppliers.filter((s) => s.totalDue > 0);
  const totalPayable = owedSuppliers.reduce((sum, s) => sum + s.totalDue, 0);
  const feedRunningOut = feedBatches.filter((b) => b.schedule && b.schedule.remaining > 0 && b.schedule.daysLeft <= 1);
  const signed = (n: number) => (n < 0 ? '− ' + tk(-n) : tk(n));

  // Money received per day over the last 30 days (customers + other income).
  const chartDays = money
    ? daysBetween(chartFrom, today).map((date) => {
        const s = summaryFor(money, date, date, now).profit;
        return { key: date, income: s.income, costs: s.costs, profit: s.profit };
      })
    : [];

  const greeting = (() => {
    const h = (now.getUTCHours() + 6) % 24;
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  })();
  const firstName = session.name.trim().split(/\s+/)[0] || 'there';
  const displayDate = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(now);
  const costRows = !month ? [] : [
    { label: 'Feed bought', value: month.profit.feed, href: '/dashboard/feed' },
    { label: "Workers' pay earned", value: month.profit.labour + month.profit.writtenOff, href: '/dashboard/employees' },
    { label: 'Animal care', value: month.profit.animalCare, href: '/dashboard/history?type=animal' },
    { label: 'Other expenses', value: month.profit.otherExpenses, href: '/dashboard/expenses' },
  ];
  const maxCost = Math.max(1, ...costRows.map((r) => r.value));

  return (
    <div className="space-y-7">
      <section className="dashboard-hero relative isolate overflow-hidden rounded-[24px] bg-gradient-to-br from-[#0b3025] via-[#104a38] to-[#0b1220] px-5 py-6 text-white shadow-[0_24px_60px_-28px_rgba(4,47,37,0.65)] sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute -right-20 -top-32 z-0 h-80 w-80 rounded-full border border-white/10" />
        <div className="pointer-events-none absolute -right-4 -top-16 z-0 h-52 w-52 rounded-full border border-white/[0.07]" />
        <div className="relative z-10 grid gap-7 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)] lg:items-center">
          <div className="min-w-0">
            <p className="dashboard-hero-date inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-xs font-medium text-emerald-100">
              <CalendarDays className="dashboard-hero-icon h-3.5 w-3.5" aria-hidden="true" />
              {displayDate}
            </p>
            <p className="dashboard-hero-greeting mt-5 text-sm font-semibold tracking-wide text-emerald-200">{greeting}, {firstName}</p>
            <h1 className="dashboard-hero-title mt-1 text-3xl font-bold tracking-tight text-white sm:text-4xl">Your farm, at a glance.</h1>
            <p className="dashboard-hero-muted mt-2 max-w-xl text-sm leading-6 text-slate-200 sm:text-base">
              {owner
                ? 'A clear view of today’s priorities and how your farm is performing this month.'
                : 'A clear view of today’s priorities and the daily work ahead.'}
            </p>
            <div className="mt-6 flex flex-wrap gap-2.5">
              <ButtonLink href="/dashboard/sales" variant="brand" className="border border-white/10 shadow-lg shadow-black/15">
                <ShoppingCart className="h-4 w-4" aria-hidden="true" /> Record a sale
              </ButtonLink>
              {owner && (
                <ButtonLink href="/dashboard/revenue" variant="secondary" className="dashboard-hero-secondary border-white/20 bg-white/10 text-white shadow-none hover:border-white/30 hover:bg-white/15">
                  <TrendingUp className="h-4 w-4" aria-hidden="true" /> View finances
                </ButtonLink>
              )}
            </div>
          </div>

          <div className="dashboard-hero-panel rounded-2xl border border-white/15 bg-white/[0.08] p-4 shadow-lg shadow-black/10 backdrop-blur-sm sm:p-5">
            <div className="dashboard-hero-panel-title flex items-center gap-2 text-sm font-semibold text-white">
              <Sprout className="dashboard-hero-icon h-4 w-4 text-emerald-200" aria-hidden="true" />
              Today on your farm
            </div>
            <div className="mt-4 divide-y divide-white/10">
              <div className="flex items-center justify-between gap-4 py-3 first:pt-0">
                <span className="dashboard-hero-muted text-sm text-slate-200">Active herd</span>
                <span className="text-sm font-semibold tabular-nums text-white">{activeCowsCount} <span className="dashboard-hero-soft font-normal text-slate-300">/ {cowCount}</span></span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <span className="dashboard-hero-muted text-sm text-slate-200">Upcoming animal care</span>
                <span className="text-sm font-semibold tabular-nums text-white">{animalsDue.length} due</span>
              </div>
              <div className="flex items-center justify-between gap-4 py-3 last:pb-0">
                <span className="dashboard-hero-muted text-sm text-slate-200">Feed stock</span>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                  {feedRunningOut.length > 0 ? (
                    <><AlertTriangle className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" /> Needs attention</>
                  ) : totalRemainingFeed <= 0 ? (
                    'Not recorded'
                  ) : (
                    <><CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" /> On track</>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Financial overview" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">At a glance</p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-ink">This month</h2>
          </div>
          <span className="hidden text-xs font-medium text-slate-500 sm:block">Updated with your latest records</span>
        </div>
        <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${month ? 'lg:grid-cols-4' : ''}`}>
        {month && (
          <>
            <StatCard
              label="Profit this month"
              value={signed(month.profit.profit)}
              Icon={TrendingUp}
              tone={month.profit.profit < 0 ? 'danger' : 'brand'}
              hint={(
                <>
                  <span>Sales {tk(month.profit.salesMade)} · costs {tk(month.profit.costs)}</span>
                  {previousMonth && <span className="ml-1 shrink-0 border-l border-line pl-2"><PeriodChange current={month.profit.profit} previous={previousMonth.profit.profit} /></span>}
                </>
              )}
              href="/dashboard/revenue"
            />
            <StatCard
              label="Received this month"
              value={tk(month.cash.moneyIn)}
              Icon={Banknote}
              tone="brand"
              hint={(
                <>
                  <span>Paid out {tk(month.cash.moneyOut)}</span>
                  {previousMonth && <span className="ml-1 shrink-0 border-l border-line pl-2"><PeriodChange current={month.cash.moneyIn} previous={previousMonth.cash.moneyIn} /></span>}
                </>
              )}
              href="/dashboard/revenue"
            />
          </>
        )}
        <StatCard label="Customers owe you" value={tk(totalDue)} Icon={HandCoins} tone={totalDue > 0 ? 'danger' : 'neutral'} hint={`${owing.length} customer${owing.length === 1 ? '' : 's'}`} href="/dashboard/customers" />
        <StatCard label="You owe suppliers" value={tk(totalPayable)} Icon={Store} tone={totalPayable > 0 ? 'warning' : 'neutral'} hint={`${owedSuppliers.length} supplier${owedSuppliers.length === 1 ? '' : 's'}`} href="/dashboard/suppliers" />
        </div>
      </section>

      {/* Farm at a glance */}
      <section className="space-y-3" aria-label="Farm resources">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Your operation</p>
        <h2 className="mt-0.5 text-lg font-bold tracking-tight text-ink">Farm resources</h2>
      </div>
      <div className="grid grid-cols-1 divide-y divide-line overflow-hidden rounded-card border border-line bg-white shadow-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {[
          { label: 'Animals', value: String(cowCount), hint: `${activeCowsCount} in herd`, href: '/dashboard/cows', Icon: PawPrint },
          { label: 'Workers', value: String(activeEmployeeCount), hint: `${workers.length} in total`, href: '/dashboard/employees', Icon: Users },
          { label: 'Feed stock', value: `${totalRemainingFeed.toLocaleString('en-IN')} kg`, hint: `${tk(Math.round(totalFeedValue))} value`, href: '/dashboard/feed', Icon: Wheat },
        ].map((f) => (
          <Link key={f.label} href={f.href} className="group flex items-center gap-3 px-4 py-4 transition-colors hover:bg-slate-50 sm:px-5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-brand-50 text-brand-700">
              <f.Icon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">{f.label}</p>
              <p className="truncate text-lg font-bold tabular-nums text-ink">{f.value}</p>
              <p className="truncate text-xs text-slate-500">{f.hint}</p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-700" aria-hidden="true" />
          </Link>
        ))}
      </div>
      </section>

      {feedRunningOut.length > 0 && (
        <Link
          href="/dashboard/feed"
          className="flex items-start gap-3 rounded-card border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-900 transition-colors hover:bg-amber-50"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <span>
            <span className="font-semibold">Feed running out:</span>{' '}
            {feedRunningOut.map((b) => `${b.name} (${b.schedule!.remaining.toLocaleString()} kg left)`).join(', ')}. Buy more soon →
          </span>
        </Link>
      )}

      {animalsDue.length > 0 && <DueSoonPanel items={animalsDue} />}

      {/* Dues */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader
            Icon={HandCoins}
            title="Who owes me"
            subtitle={owing.length === 0 ? 'Nobody owes you right now.' : `${owing.length} customer${owing.length === 1 ? '' : 's'} with unpaid sales · ${tk(totalDue)}`}
            actions={<ButtonLink href="/dashboard/customers" variant="secondary" size="sm">All customers <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>}
          />
          {owing.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {owing.slice(0, 6).map((c) => (
                <li key={c.id} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/70 sm:px-6">
                  <Link href={`/dashboard/customers/${c.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                        <CustomerTypeBadge type={c.type} />
                      </div>
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                        {c.phone ? <><Phone className="h-3 w-3" /> {c.phone} · </> : null}
                        Bought {tk(c.totalSold)} · paid {tk(c.totalPaid)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-red-600">{tk(c.totalDue)}</p>
                  </Link>
                  <CollectButton party={{ id: c.id, name: c.name, totalDue: c.totalDue }} />
                </li>
              ))}
            </ul>
          )}
          {owing.length > 6 && (
            <Link href="/dashboard/customers" className="block border-t border-slate-100 py-3 text-center text-xs font-semibold text-slate-500 hover:text-ink">
              + {owing.length - 6} more
            </Link>
          )}
        </Card>

        <Card>
          <CardHeader
            Icon={Store}
            title="Who I owe"
            subtitle={owedSuppliers.length === 0 ? 'You owe no suppliers right now.' : `${owedSuppliers.length} supplier${owedSuppliers.length === 1 ? '' : 's'} with unpaid feed · ${tk(totalPayable)}`}
            actions={<ButtonLink href="/dashboard/suppliers" variant="secondary" size="sm">All suppliers <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>}
          />
          {owedSuppliers.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {owedSuppliers.slice(0, 6).map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-slate-50/70 sm:px-6">
                  <Link href={`/dashboard/suppliers/${s.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{s.name}</p>
                      <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                        {s.phone ? <><Phone className="h-3 w-3" /> {s.phone} · </> : null}
                        Bought {tk(s.totalBought)} · paid {tk(s.totalPaid)}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums text-red-600">{tk(s.totalDue)}</p>
                  </Link>
                  <CollectButton mode="pay" party={{ id: s.id, name: s.name, totalDue: s.totalDue }} />
                </li>
              ))}
            </ul>
          )}
          {owedSuppliers.length > 6 && (
            <Link href="/dashboard/suppliers" className="block border-t border-slate-100 py-3 text-center text-xs font-semibold text-slate-500 hover:text-ink">
              + {owedSuppliers.length - 6} more
            </Link>
          )}
        </Card>
      </div>

      {month && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <IncomeCostChart
            chart={chartDays}
            title="Last 30 days"
            action={<ButtonLink href="/dashboard/revenue" variant="secondary" size="sm">Details <ArrowRight className="h-3.5 w-3.5" /></ButtonLink>}
          />

          {/* This month's costs */}
          <Card>
            <CardHeader title="This month's costs" subtitle={`${tk(month.profit.costs)} so far`} />
            <ul className="space-y-5 px-5 py-5 sm:px-6">
              {costRows.map((r) => (
                <li key={r.label}>
                  <Link href={r.href} className="group block">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="text-slate-600 group-hover:text-ink">{r.label}</span>
                      <span className="font-semibold tabular-nums text-ink">{tk(r.value)}</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-700 transition-[width,filter] group-hover:brightness-110" style={{ width: `${(r.value / maxCost) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-right text-[11px] font-medium tabular-nums text-slate-400">{Math.round((r.value / maxCost) * 100)}% of largest cost</p>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {/* Recent */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Recent sales" subtitle="The last five sales recorded" actions={<Link href="/dashboard/sales" className="text-xs font-semibold text-brand-700 hover:underline">View all</Link>} />
          {recentSales.length === 0 ? (
            <EmptyState Icon={ShoppingCart} title="No sales yet" body="Record your first sale to see it here." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentSales.map((sale) => (
                <li key={sale.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{sale.customerName}</p>
                    <p className="text-xs text-slate-500">{fmtDate(sale.createdAt)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <p className="text-sm font-semibold tabular-nums text-ink">{tk(sale.amount)}</p>
                    <PaymentStatusPill status={sale.customerId ? sale.status : sale.status === 'paid' ? 'paid' : 'pending'} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Recently added animals" subtitle="The last five animals registered" actions={<Link href="/dashboard/cows" className="text-xs font-semibold text-brand-700 hover:underline">View all</Link>} />
          {recentCows.length === 0 ? (
            <EmptyState Icon={PawPrint} title="No animals yet" body="Add your animals with a photo and Cow ID." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentCows.map((cow) => (
                <li key={cow.id}>
                  <Link href={`/dashboard/cows/${cow.id}`} className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-slate-50/70 sm:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">
                        {cow.name} <span className="text-xs font-normal text-slate-500">({cow.tagNumber})</span>
                      </p>
                      <p className="text-xs text-slate-500">{cow.breed || 'Breed not set'}</p>
                    </div>
                    <StatusBadge status={cow.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
