"use client";

import { useConfirm, useToast } from '@/components/ui/Feedback';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Trash2, Edit3, Wallet, HandCoins, AlertCircle, FileText, Users, Milk, CalendarDays, SlidersHorizontal, ArrowRight } from 'lucide-react';
import type { Cow, Sale } from '@farm/shared-types';
import { webApiClient } from '@farm/api-client';
import { LIST_PERIODS, inListPeriod, type ListPeriod } from '@farm/business-logic';
import SaleFormModal from '@/components/sales/SaleFormModal';
import type { PickerCustomer } from '@/components/sales/CustomerPicker';
import {
  SummaryCard,
  PaymentStatusPill,
  CustomerTypeBadge,
  productTypeInfo,
  salePaid,
  tk,
  fmtDate,
  litres,
  todayStr,
} from '@/components/sales/shared';

const STATUS_FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'pending', label: 'Due' },
];

const chip = (active: boolean) =>
  `rounded-full px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 ${
    active ? 'sales-accent-bg bg-brand-700 text-white shadow-sm' : 'border border-line bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'
  }`;

export default function SalesManager({
  initialSales,
  activeCows,
  customers,
  totalDue,
  defaultMilkPrice,
}: {
  initialSales: Sale[];
  activeCows: Cow[];
  customers: PickerCustomer[];
  /** What all customers owe right now. */
  totalDue: number;
  defaultMilkPrice: number;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [period, setPeriod] = useState<ListPeriod>('today');
  const [modal, setModal] = useState<{ sale: Sale | null } | null>(null);

  async function handleDelete(sale: Sale) {
    const paid = salePaid(sale);
    const msg = paid > 0 && sale.customerId
      ? `Delete this sale of ${tk(sale.amount)}? The ${tk(paid)} paid on it stays with ${sale.customerName} and will cover their other dues (or become advance).`
      : `Delete this sale of ${tk(sale.amount)}?`;
    if (!(await confirm({ title: msg, tone: 'danger' }))) return;
    try {
      await webApiClient.delete(`/api/sales/${sale.id}`);
      router.refresh();
    } catch {
      toast('Failed to delete sale.', 'error');
    }
  }

  const q = search.trim().toLowerCase();
  const filtered = initialSales.filter((sale) => {
    const matchesSearch =
      !q ||
      sale.customerName.toLowerCase().includes(q) ||
      (sale.cow && (sale.cow.name.toLowerCase().includes(q) || sale.cow.tagNumber.toLowerCase().includes(q)));
    const status = sale.customerId ? sale.status : sale.status === 'paid' ? 'paid' : 'pending';
    const matchesStatus = statusFilter === 'all' || status === statusFilter;
    const matchesType = typeFilter === 'all' || sale.customer?.type === typeFilter;
    const matchesPeriod = inListPeriod(sale.createdAt, period);
    return matchesSearch && matchesStatus && matchesType && matchesPeriod;
  });

  const sold = filtered.reduce((s, x) => s + x.amount, 0);
  const paid = filtered.reduce((s, x) => s + salePaid(x), 0);
  // Milk litres and taka in the same filtered sales (the rule milkLitres uses in business-logic).
  const milk = filtered.filter((x) => x.saleType === 'milk');
  const milkLitres = milk.reduce((s, x) => s + (x.quantity ?? 0), 0);
  const milkAmount = milk.reduce((s, x) => s + x.amount, 0);
  const periodLabel = LIST_PERIODS.find((item) => item.value === period)?.label ?? 'Today';
  const periodTitle = period === 'today' ? "Today's" : period === '7d' ? 'Last 7 days' : period === 'month' ? 'This month' : period === 'lastmonth' ? 'Last month' : 'All-time';
  const todayLabel = new Date(`${todayStr()}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const noSalesToday = period === 'today' && !search.trim() && statusFilter === 'all' && typeFilter === 'all';
  const showTodayEmpty = filtered.length === 0 && noSalesToday;

  return (
    <div className="space-y-7">
      <section className="relative isolate overflow-hidden rounded-[24px] border border-line bg-gradient-to-br from-white via-white to-brand-50 px-5 py-6 shadow-card sm:px-7 sm:py-7">
        <div className="pointer-events-none absolute -right-14 -top-20 -z-10 h-64 w-64 rounded-full border border-brand-200/70" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-brand-800 shadow-sm">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              {todayLabel}
            </p>
            <p className="mt-4 text-xs font-semibold uppercase tracking-[0.14em] text-brand-700">Sales & collections</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">Daily sales</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              Today&apos;s transactions, payments and customer balances — all in one place.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/dashboard/customers"
              className="inline-flex h-11 items-center gap-2 rounded-control border border-line bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Customers & dues
            </Link>
            <button
              type="button"
              onClick={() => setModal({ sale: null })}
              className="sales-accent-bg inline-flex h-11 items-center gap-2 rounded-control bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Record sale
            </button>
          </div>
        </div>
      </section>

      <section aria-label={`${periodLabel} sales summary`} className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-700">Performance</p>
            <h2 className="mt-0.5 text-lg font-bold tracking-tight text-ink">{periodTitle} summary</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">{filtered.length} matching sale{filtered.length === 1 ? '' : 's'}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <SummaryCard label={`Sold ${period === 'today' ? 'today' : 'in period'}`} value={tk(sold)} Icon={Wallet} tone="slate" hint={`${filtered.length} sale${filtered.length === 1 ? '' : 's'}`} />
          <SummaryCard
            label={`Milk ${period === 'today' ? 'today' : 'sold'}`}
            value={litres(milkLitres)}
            Icon={Milk}
            tone="slate"
            hint={milkLitres > 0 ? `${tk(milkAmount)} · avg ${tk(Math.round((milkAmount / milkLitres) * 100) / 100)}/L` : 'No milk sales in this view'}
          />
          <SummaryCard label="Received on sales" value={tk(paid)} Icon={HandCoins} tone="emerald" hint={period === 'today' ? "Paid on today's sales" : 'Payments on these sales'} />
          <Link href="/dashboard/customers" className="block">
            <SummaryCard label="Outstanding customer dues" value={tk(totalDue)} Icon={AlertCircle} tone="red" hint="All-time balance · view customers →" />
          </Link>
        </div>
      </section>

      <section className="space-y-4 rounded-card border border-line bg-white p-4 shadow-card sm:p-5" aria-label="Filter sales">
        <div className="flex items-center gap-2 text-sm font-semibold text-ink">
          <SlidersHorizontal className="h-4 w-4 text-brand-700" aria-hidden="true" />
          Find a sale
        </div>
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="space-y-3">
            <div>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Date range</p>
              <div className="flex flex-wrap gap-2">
                {LIST_PERIODS.map(({ value, label }) => (
                  <button key={value} type="button" onClick={() => setPeriod(value)} aria-pressed={period === value} className={chip(period === value)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Payment</p>
                <div className="flex flex-wrap gap-2">
                  {STATUS_FILTERS.map((s) => (
                    <button key={s.value} type="button" onClick={() => setStatusFilter(s.value)} aria-pressed={statusFilter === s.value} className={chip(statusFilter === s.value)}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-slate-500">Customer type</p>
                <div className="flex flex-wrap gap-2">
                  {['all', 'regular', 'new'].map((t) => (
                    <button key={t} type="button" onClick={() => setTypeFilter(t)} aria-pressed={typeFilter === t} className={`${chip(typeFilter === t)} capitalize`}>
                      {t === 'all' ? 'All' : t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="relative w-full xl:max-w-sm">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search sales"
              placeholder="Search customer or cow tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-control border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-600/10"
            />
          </div>
        </div>
      </section>

      {showTodayEmpty && (
        <div className="rounded-card border border-dashed border-brand-200 bg-brand-50/50 px-5 py-9 text-center sm:py-11">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-brand-700 shadow-sm">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-bold text-ink">No sales recorded today</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Your daily view is ready. Record the first sale or browse previous transactions.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={() => setModal({ sale: null })} className="sales-accent-bg inline-flex h-10 items-center gap-2 rounded-control bg-brand-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-brand-800">
              <Plus className="h-4 w-4" aria-hidden="true" /> Record a sale
            </button>
            <button type="button" onClick={() => setPeriod('all')} className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
              View all sales <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Phones: one card per sale, so amount, due and status are always visible. */}
      {!showTodayEmpty && (
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-card border border-line bg-white shadow-card sm:hidden">
        {filtered.length === 0 ? (
          <li className="py-12 text-center text-sm text-slate-500">No sales match these filters.</li>
        ) : (
          filtered.map((sale) => {
            const info = productTypeInfo(sale.saleType);
            const due = Math.max(0, sale.amount - salePaid(sale));
            const status = sale.customerId ? sale.status : sale.status === 'paid' ? 'paid' : 'pending';
            return (
              <li key={sale.id} className="flex items-start gap-3 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    {sale.customerId ? (
                      <Link href={`/dashboard/customers/${sale.customerId}`} className="truncate text-sm font-semibold text-ink">{sale.customerName}</Link>
                    ) : (
                      <span className="truncate text-sm font-semibold text-ink">{sale.customerName}</span>
                    )}
                    <PaymentStatusPill status={status} />
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {info.label}
                    {sale.quantity != null && sale.unitPrice != null ? ` · ${sale.quantity}${info.unit ? ` ${info.unit}` : ''} × ${tk(sale.unitPrice)}` : ''} · {fmtDate(sale.createdAt)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-sm font-bold tabular-nums text-ink">{tk(sale.amount)}</p>
                  {due > 0 && <p className="text-xs font-semibold tabular-nums text-red-600">Due {tk(due)}</p>}
                  <div className="mt-1 flex justify-end gap-1">
                    <button onClick={() => setModal({ sale })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink" aria-label={`Edit sale to ${sale.customerName}`}>
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button onClick={() => handleDelete(sale)} className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label={`Delete sale to ${sale.customerName}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })
        )}
      </ul>
      )}

      {!showTodayEmpty && (
      <div className="hidden overflow-x-auto rounded-card border border-line bg-white shadow-card sm:block">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              {['Customer', 'Product', 'Qty × Price', 'Amount', 'Paid', 'Due', 'Status', 'Date'].map((h) => (
                <th key={h} className="px-5 py-3.5 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">{h}</th>
              ))}
              <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                  No sales match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((sale) => {
                const info = productTypeInfo(sale.saleType);
                const salePaidAmt = salePaid(sale);
                const due = Math.max(0, sale.amount - salePaidAmt);
                const status = sale.customerId ? sale.status : sale.status === 'paid' ? 'paid' : 'pending';
                return (
                  <tr key={sale.id} className="transition hover:bg-slate-50/50">
                    <td className="whitespace-nowrap px-5 py-4">
                      <div className="flex items-center gap-2">
                        {sale.customerId ? (
                          <Link href={`/dashboard/customers/${sale.customerId}`} className="text-sm font-semibold text-ink hover:underline">
                            {sale.customerName}
                          </Link>
                        ) : (
                          <span className="text-sm font-semibold text-ink">{sale.customerName}</span>
                        )}
                        {sale.customer && <CustomerTypeBadge type={sale.customer.type} />}
                      </div>
                      {sale.cow && <p className="text-[11px] text-slate-400">{sale.cow.name} ({sale.cow.tagNumber})</p>}
                      {sale.notes && (
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <FileText className="h-3 w-3" /> {sale.notes}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${info.color}`}>
                        {info.label}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {sale.quantity != null && sale.unitPrice != null ? (
                        <span>
                          {sale.quantity}{info.unit ? ` ${info.unit}` : ''} × {tk(sale.unitPrice)}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm font-bold text-ink">{tk(sale.amount)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-brand-700">{tk(salePaidAmt)}</td>
                    <td className={`whitespace-nowrap px-5 py-4 text-sm font-semibold ${due > 0 ? 'text-red-600' : 'text-slate-300'}`}>
                      {due > 0 ? tk(due) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4"><PaymentStatusPill status={status} /></td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-500">{fmtDate(sale.createdAt)}</td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <div className="flex justify-end gap-1">
                        <button
                          onClick={() => setModal({ sale })}
                          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-ink"
                          aria-label={`Edit sale to ${sale.customerName}`}
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(sale)}
                          className="rounded-lg p-2 text-red-500 transition hover:bg-red-50 hover:text-red-700"
                          aria-label={`Delete sale to ${sale.customerName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      )}

      {modal && (
        <SaleFormModal
          customers={customers}
          activeCows={activeCows}
          sale={modal.sale}
          defaultMilkPrice={defaultMilkPrice}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
