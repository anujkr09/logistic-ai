'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';

type Role = 'admin' | 'staff' | 'driver' | 'customer';
type Invoice = { id: string; invoiceNumber: string; shipmentId: string; billToName: string; billToEmail?: string; currency: 'INR'; lineItems: Array<{ description: string; quantity: number; lineTotalPaise: number }>; subtotalPaise: number; taxPaise: number; totalPaise: number; dueAt: string | null; status: 'draft' | 'issued' | 'paid' | 'void'; issuedAt: string | null; paidAt: string | null; paymentReference: string; voidReason: string };
type EligibleShipment = { id: string; trackingNumber: string; destination: string; billToName: string; billToEmail: string };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

function rupeesToPaise(value: FormDataEntryValue | null) {
  const text = String(value || '').trim();
  if (!/^\d{1,11}(\.\d{1,2})?$/.test(text)) return null;
  const [rupees, paise = ''] = text.split('.');
  const amount = Number(rupees) * 100 + Number(paise.padEnd(2, '0'));
  return Number.isSafeInteger(amount) ? amount : null;
}

export default function BillingPage() {
  const [role, setRole] = useState<Role | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [eligible, setEligible] = useState<EligibleShipment[]>([]);
  const [message, setMessage] = useState('Loading billing records...');
  const [busyId, setBusyId] = useState('');
  const load = useCallback(async () => {
    try {
      const account = await apiGet<{ user: { role: Role } }>('/api/auth/me');
      if (account.user.role === 'driver') { window.location.assign('/driver'); return; }
      setRole(account.user.role);
      const result = await apiGet<{ invoices: Invoice[] }>('/api/invoices'); setInvoices(result.invoices);
      if (account.user.role === 'admin' || account.user.role === 'staff') {
        const shipments = await apiGet<{ shipments: EligibleShipment[] }>('/api/invoices/eligible-shipments'); setEligible(shipments.shipments);
      }
      setMessage('');
    } catch { window.location.assign('/login'); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function createInvoice(form: FormData) {
    const unitPricePaise = rupeesToPaise(form.get('amountRupees'));
    const taxPaise = rupeesToPaise(form.get('taxRupees'));
    const dueDate = String(form.get('dueDate') || '');
    if (unitPricePaise === null || unitPricePaise <= 0 || taxPaise === null) { setMessage('Enter valid invoice and tax amounts in rupees.'); return; }
    setBusyId('create'); setMessage('');
    try {
      await apiPost('/api/invoices', {
        shipmentId: form.get('shipmentId'),
        lineItems: [{ description: form.get('description'), quantity: 1, unitPricePaise }],
        taxPaise,
        ...(dueDate ? { dueAt: new Date(`${dueDate}T23:59:59.000Z`).toISOString() } : {}),
      });
      setMessage('Draft invoice created. Review and issue it when ready.'); await load();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The invoice could not be created.'); }
    finally { setBusyId(''); }
  }

  async function action(invoice: Invoice, type: 'issue' | 'mark-paid' | 'void') {
    let payload: unknown = {};
    if (type === 'mark-paid') {
      const reference = window.prompt('Enter the actual payment reference, or leave blank:');
      if (reference === null) return;
      payload = { paymentReference: reference };
    }
    if (type === 'void') {
      const reason = window.prompt('Enter a reason for voiding this invoice:');
      if (!reason) return;
      payload = { reason };
    }
    setBusyId(invoice.id); setMessage('');
    try { await apiPost(`/api/invoices/${invoice.id}/${type}`, payload); await load(); setMessage(type === 'mark-paid' ? 'Payment recorded.' : type === 'issue' ? 'Invoice issued.' : 'Invoice voided.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The invoice could not be updated.'); }
    finally { setBusyId(''); }
  }

  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link><nav className="flex gap-4 text-sm"><Link href="/shipments" className="text-[#4d148c]">Shipments</Link><Link href="/reports" className="text-[#4d148c]">Reports</Link></nav></header><section className="mx-auto mt-12 max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#0e8f87]">Billing</p><h1 className="mt-3 text-4xl font-semibold">Invoices and recorded payments</h1><p className="mt-3 max-w-3xl text-[#64748b]">Invoice amounts are entered by staff for delivered shipments. Payments appear in reports only after staff record receipt.</p>
    {message && <p role="status" className="mt-5 rounded-lg bg-white p-4 text-sm text-[#17324d]">{message}</p>}
    {(role === 'admin' || role === 'staff') && <section className="mt-8 rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Prepare an invoice</h2><p className="mt-2 text-sm text-[#64748b]">Only delivered shipments without an active invoice are listed.</p><form action={createInvoice} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <label className="text-sm font-medium sm:col-span-2 lg:col-span-3">Delivered shipment<select name="shipmentId" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] bg-white px-3 py-2.5"><option value="" disabled>Select a shipment</option>{eligible.map((shipment) => <option key={shipment.id} value={shipment.id}>{shipment.trackingNumber} · {shipment.destination} · {shipment.billToName}</option>)}</select></label>
      <label className="text-sm font-medium">Charge description<input name="description" required maxLength={200} placeholder="Delivery service" className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <label className="text-sm font-medium">Actual charge (INR)<input name="amountRupees" type="number" min="0.01" max="10000000000" step="0.01" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <label className="text-sm font-medium">Tax amount (INR)<input name="taxRupees" type="number" min="0" max="10000000000" step="0.01" defaultValue="0" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <label className="text-sm font-medium">Due date (optional)<input name="dueDate" type="date" className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>
      <button disabled={busyId === 'create' || !eligible.length} className="self-end rounded-lg bg-[#4d148c] px-5 py-3 font-semibold text-white disabled:opacity-50">{busyId === 'create' ? 'Creating...' : 'Create draft invoice'}</button>
    </form></section>}
    <section className="mt-8 space-y-4">{invoices.length ? invoices.map((invoice) => <article key={invoice.id} className="rounded-2xl border border-[#e2d8f1] bg-white p-5 sm:p-6"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-[#64748b]">{invoice.invoiceNumber}</p><h2 className="mt-1 text-lg font-semibold">{invoice.billToName}</h2><Link href={`/shipments/${invoice.shipmentId}`} className="mt-1 inline-block text-sm text-[#4d148c]">View shipment</Link></div><span className="rounded-full bg-[#e5faf7] px-3 py-1.5 text-sm font-medium capitalize text-[#17324d]">{invoice.status}</span></div><div className="mt-4 rounded-lg bg-[#fbf8ff] px-4 py-3">{invoice.lineItems.map((item, index) => <div key={`${item.description}-${index}`} className="flex justify-between gap-3 py-1 text-sm"><span>{item.description} · {item.quantity} item(s)</span><span>{money.format(item.lineTotalPaise / 100)}</span></div>)}</div><div className="mt-5 grid gap-4 border-t border-[#e9e2f2] pt-4 sm:grid-cols-4"><Amount label="Subtotal" value={invoice.subtotalPaise} /><Amount label="Tax" value={invoice.taxPaise} /><Amount label="Total" value={invoice.totalPaise} /><div><p className="text-xs text-[#64748b]">Payment recorded</p><p className="mt-1 text-sm">{invoice.paidAt ? new Date(invoice.paidAt).toLocaleDateString('en') : 'No'}</p></div></div>{invoice.dueAt && <p className="mt-3 text-sm text-[#64748b]">Due {new Date(invoice.dueAt).toLocaleDateString('en')}</p>}{invoice.voidReason && <p className="mt-3 text-sm text-[#64748b]">Void reason: {invoice.voidReason}</p>}
      {(role === 'admin' || role === 'staff') && <div className="mt-5 flex flex-wrap gap-2">{invoice.status === 'draft' && <button disabled={busyId === invoice.id} onClick={() => void action(invoice, 'issue')} className="rounded-lg bg-[#4d148c] px-4 py-2 text-sm font-semibold text-white">Issue invoice</button>}{invoice.status === 'issued' && <button disabled={busyId === invoice.id} onClick={() => void action(invoice, 'mark-paid')} className="rounded-lg bg-[#4d148c] px-4 py-2 text-sm font-semibold text-white">Record payment received</button>}{['draft', 'issued'].includes(invoice.status) && <button disabled={busyId === invoice.id} onClick={() => void action(invoice, 'void')} className="rounded-lg border border-[#d6cdec] px-4 py-2 text-sm">Void invoice</button>}</div>}
    </article>) : !message && <p className="rounded-xl bg-white p-8 text-sm text-[#64748b]">No invoices are recorded for this account.</p>}</section>
  </section></main>;
}

function Amount({ label, value }: { label: string; value: number }) { return <div><p className="text-xs text-[#64748b]">{label}</p><p className="mt-1 text-sm font-medium">{money.format(value / 100)}</p></div>; }
