'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';

type ShipmentReport = { totalShipments: number; statusCounts: Array<{ status: string; count: number }>; averageActualDeliveryDays: number | null; deliveriesWithRecordedTimes: number };
type BillingReport = { currency: 'INR'; invoiceStates: Array<{ status: string; count: number; totalPaise: number }>; paymentsRecorded: { count: number; totalPaise: number } };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export default function ReportsPage() {
  const [shipments, setShipments] = useState<ShipmentReport | null>(null);
  const [billing, setBilling] = useState<BillingReport | null>(null);
  const [message, setMessage] = useState('Loading reports...');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const query = (start: string, end: string) => { const params = new URLSearchParams(); if (start) params.set('from', start); if (end) params.set('to', end); return params.size ? `?${params}` : ''; };
  const load = useCallback(async (start = '', end = '') => {
    try {
      const account = await apiGet<{ user: { role: string } }>('/api/auth/me');
      if (account.user.role !== 'admin' && account.user.role !== 'staff') { window.location.assign(account.user.role === 'driver' ? '/driver' : '/shipments'); return; }
      const suffix = query(start, end);
      const [shipmentReport, billingReport] = await Promise.all([
        apiGet<ShipmentReport>(`/api/reports/shipments${suffix}`),
        apiGet<BillingReport>(`/api/reports/billing${suffix}`),
      ]);
      setShipments(shipmentReport); setBilling(billingReport); setMessage('');
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Reports could not be loaded.'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function filter(form: FormData) {
    const start = String(form.get('from') || ''); const end = String(form.get('to') || '');
    setFrom(start); setTo(end); setMessage('Loading reports...'); await load(start, end);
  }

  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link><nav className="flex gap-4 text-sm"><Link href="/shipments" className="text-[#4d148c]">Shipments</Link><Link href="/billing" className="text-[#4d148c]">Billing</Link></nav></header><section className="mx-auto mt-12 max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#0e8f87]">Reports</p><h1 className="mt-3 text-4xl font-semibold">Operations and billing</h1><p className="mt-3 text-[#64748b]">Reports use shipment events and invoice records entered by your team.</p>
    <form action={filter} className="mt-6 flex flex-wrap items-end gap-3 rounded-2xl border border-[#e2d8f1] bg-white p-5"><label className="text-sm">From<input name="from" type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 block rounded-lg border border-[#d6cdec] px-3 py-2" /></label><label className="text-sm">Through<input name="to" type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 block rounded-lg border border-[#d6cdec] px-3 py-2" /></label><button className="rounded-lg bg-[#4d148c] px-4 py-2.5 text-sm font-semibold text-white">Apply dates</button><button type="button" onClick={() => { setFrom(''); setTo(''); setMessage('Loading reports...'); void load(); }} className="rounded-lg border border-[#d6cdec] px-4 py-2.5 text-sm">All dates</button></form>
    {message && <p role="status" className="mt-5 rounded-lg bg-white p-4 text-sm text-[#17324d]">{message}</p>}
    {shipments && billing && <div className="mt-7 grid gap-6 xl:grid-cols-2"><section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Shipment report</h2><p className="mt-1 text-sm text-[#64748b]">Bookings in the selected period</p><p className="mt-5 text-3xl font-semibold">{shipments.totalShipments}</p><p className="text-sm text-[#64748b]">shipments recorded</p><div className="mt-6 space-y-4">{shipments.statusCounts.map((item) => <div key={item.status}><div className="mb-1 flex justify-between text-sm"><span>{item.status}</span><span className="font-medium">{item.count}</span></div><div className="h-2 overflow-hidden rounded-full bg-[#edf1ee]"><div className="h-full rounded-full bg-[#0e8f87]" style={{ width: `${shipments.totalShipments ? item.count / shipments.totalShipments * 100 : 0}%` }} /></div></div>)}</div><div className="mt-6 border-t border-[#e9e2f2] pt-4"><p className="text-sm text-[#64748b]">Average recorded delivery time</p><p className="mt-1 text-lg font-semibold">{shipments.averageActualDeliveryDays === null ? 'No completed delivery times recorded' : `${shipments.averageActualDeliveryDays} days`}</p><p className="mt-1 text-xs text-[#64748b]">Based on {shipments.deliveriesWithRecordedTimes} delivered shipment(s) with recorded booking and delivery events.</p></div></section>
      <section className="rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Billing report</h2><p className="mt-1 text-sm text-[#64748b]">Invoice records created in the selected period</p><div className="mt-5 divide-y divide-[#e9e2f2]">{billing.invoiceStates.map((item) => <div key={item.status} className="flex items-center justify-between gap-4 py-3"><div><p className="font-medium capitalize">{item.status}</p><p className="text-xs text-[#64748b]">{item.count} invoice(s)</p></div><p className="font-medium">{money.format(item.totalPaise / 100)}</p></div>)}</div><div className="mt-5 rounded-xl bg-[#f4f7f4] p-4"><p className="text-sm text-[#64748b]">Payments staff recorded as received during this period</p><p className="mt-1 text-2xl font-semibold">{money.format(billing.paymentsRecorded.totalPaise / 100)}</p><p className="mt-1 text-xs text-[#64748b]">{billing.paymentsRecorded.count} payment(s) recorded</p></div></section></div>}
  </section></main>;
}
