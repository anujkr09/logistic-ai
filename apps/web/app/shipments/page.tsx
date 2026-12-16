'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';

type Role = 'admin' | 'staff' | 'driver' | 'customer';
type Shipment = { id: string; trackingNumber: string; status: string; createdAt: string; recipient?: { city: string; country: string }; parcel: { weightKg: number; packageCount: number } };
type Address = { contactName: string; phone: string; email?: string; addressLine: string; city: string; country: string };
function readAddress(form: FormData, prefix: string): Address {
  return { contactName: String(form.get(`${prefix}Name`) || ''), phone: String(form.get(`${prefix}Phone`) || ''), email: String(form.get(`${prefix}Email`) || ''), addressLine: String(form.get(`${prefix}Address`) || ''), city: String(form.get(`${prefix}City`) || ''), country: String(form.get(`${prefix}Country`) || '') };
}

export default function ShipmentsPage() {
  const [role, setRole] = useState<Role | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [message, setMessage] = useState('Loading shipments...');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [account, result] = await Promise.all([apiGet<{ user: { role: Role } }>('/api/auth/me'), apiGet<{ shipments: Shipment[] }>('/api/shipments')]);
      setRole(account.user.role); setShipments(result.shipments); setMessage('');
    } catch { window.location.assign('/login'); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function book(form: FormData) {
    setBusy(true); setMessage('');
    try {
      const result = await apiPost<{ shipment: { id: string } }>('/api/shipments', {
        sender: readAddress(form, 'sender'), recipient: readAddress(form, 'recipient'), customerEmail: form.get('customerEmail'),
        parcel: { description: form.get('description'), weightKg: form.get('weightKg'), packageCount: form.get('packageCount') },
        alertsEnabled: form.get('alertsEnabled') === 'yes',
      });
      window.location.assign(`/shipments/${result.shipment.id}`);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The shipment could not be booked.'); }
    finally { setBusy(false); }
  }
  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-6xl items-center justify-between"><Link href="/dashboard" className="font-bold tracking-[.18em] text-[#17324d]">ZYRAVIQ</Link><Link href="/track" className="text-sm font-medium text-[#4d148c]">Public tracking</Link></header>
    <section className="mx-auto mt-12 max-w-6xl"><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#0e8f87]">Shipment operations</p><h1 className="mt-3 text-4xl font-semibold">Shipments</h1>
      {message && <p role="status" className="mt-5 rounded-lg bg-white p-4 text-sm text-[#17324d]">{message}</p>}
      {(role === 'admin' || role === 'staff') && <section id="book-shipment" className="mt-8 rounded-2xl border border-[#e2d8f1] bg-white p-6"><h2 className="text-xl font-semibold">Book a shipment</h2><p className="mt-2 text-sm text-[#64748b]">Enter the actual sender, recipient, and parcel details.</p>
        <form action={book} className="mt-6 space-y-6"><div className="grid gap-6 lg:grid-cols-2"><AddressFields prefix="sender" title="Sender / pickup" /><AddressFields prefix="recipient" title="Recipient / delivery" /></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><label className="text-sm font-medium">Customer account email (optional)<input name="customerEmail" type="email" className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label><label className="text-sm font-medium">Parcel description<input name="description" maxLength={200} className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label><label className="text-sm font-medium">Weight (kg)<input name="weightKg" type="number" min="0.01" max="1000" step="0.01" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label><label className="text-sm font-medium">Package count<input name="packageCount" type="number" min="1" max="100" defaultValue="1" required className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label></div>
          <label className="flex max-w-2xl items-start gap-3 text-sm leading-6 text-[#64748b]"><input type="checkbox" name="alertsEnabled" value="yes" className="mt-1 size-4 accent-[#4d148c]" /><span>I have permission to send shipment status updates by text and email to the contacts listed above.</span></label>
          <button disabled={busy} className="rounded-lg bg-[#4d148c] px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? 'Booking...' : 'Book shipment'}</button></form>
      </section>}
      <section className="mt-8 overflow-hidden rounded-2xl border border-[#e2d8f1] bg-white"><div className="border-b border-[#e9e2f2] px-6 py-4"><h2 className="font-semibold">Shipment records</h2></div>{shipments.length ? <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#fbf8ff] text-[#64748b]"><tr><th className="px-6 py-3 font-medium">Tracking number</th><th className="px-6 py-3 font-medium">Destination</th><th className="px-6 py-3 font-medium">Parcel</th><th className="px-6 py-3 font-medium">Status</th><th className="px-6 py-3 font-medium">Booked</th></tr></thead><tbody className="divide-y divide-[#e9e2f2]">{shipments.map((shipment) => <tr key={shipment.id}><td className="px-6 py-4"><Link href={`/shipments/${shipment.id}`} className="font-semibold text-[#4d148c]">{shipment.trackingNumber}</Link></td><td className="px-6 py-4">{shipment.recipient ? `${shipment.recipient.city}, ${shipment.recipient.country}` : 'Delivery location'}</td><td className="px-6 py-4">{shipment.parcel.weightKg} kg · {shipment.parcel.packageCount} package(s)</td><td className="px-6 py-4">{shipment.status}</td><td className="px-6 py-4">{new Date(shipment.createdAt).toLocaleDateString('en')}</td></tr>)}</tbody></table></div> : !message && <p className="px-6 py-8 text-sm text-[#64748b]">No shipments are available for this account.</p>}</section>
    </section>
  </main>;
}

function AddressFields({ prefix, title }: { prefix: string; title: string }) {
  return <fieldset className="rounded-xl border border-[#e2e9e3] p-4"><legend className="px-2 font-semibold">{title}</legend><div className="grid gap-3 sm:grid-cols-2">{[
    [`${prefix}Name`, 'Contact name', 'text'], [`${prefix}Phone`, 'Phone', 'tel'], [`${prefix}Email`, 'Email (optional)', 'email'], [`${prefix}Address`, 'Street address', 'text'], [`${prefix}City`, 'City', 'text'], [`${prefix}Country`, 'Country', 'text'],
  ].map(([name, label, type]) => <label key={name} className="text-sm font-medium">{label}{name.endsWith('Phone') && <span className="block font-normal text-[#64748b]">Use international format, such as +919876543210.</span>}<input name={name} type={type} required={!label.includes('optional')} maxLength={300} placeholder={name.endsWith('Phone') ? '+919876543210' : undefined} className="mt-2 block w-full rounded-lg border border-[#d6cdec] px-3 py-2.5" /></label>)}</div></fieldset>;
}
