'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { apiDownload, apiGet, apiPost, apiUpload } from '@/lib/api';

type User = { id: string; role: 'admin' | 'staff' | 'driver' | 'customer' };
type Address = { contactName: string; phone: string; email?: string; addressLine: string; city: string; country: string };
type Shipment = { id: string; trackingNumber: string; status: string; assignedDriverId?: string | null; assignmentHistory?: Array<{ driverId: string; assignedAt: string }>; proofOfDelivery?: { recipientName: string; capturedAt: string } | null; sender?: Address; recipient?: Address; parcel: { description: string; weightKg: number; packageCount: number }; history: Array<{ status: string; occurredAt: string; city: string; country: string }> };
type Driver = { id: string; name: string };
const nextStatuses: Record<string, string[]> = { Booked: ['Picked Up', 'Exception', 'Cancelled'], 'Picked Up': ['In Transit', 'Exception'], 'In Transit': ['Out for Delivery', 'Exception'], 'Out for Delivery': ['In Transit', 'Exception'], Exception: ['In Transit', 'Out for Delivery', 'Cancelled'], Delivered: [], Cancelled: [] };

export default function ShipmentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<User | null>(null);
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [message, setMessage] = useState('Loading shipment...');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try {
      const [account, result] = await Promise.all([apiGet<{ user: User }>('/api/auth/me'), apiGet<{ shipment: Shipment }>(`/api/shipments/${encodeURIComponent(id)}`)]);
      setUser(account.user); setShipment(result.shipment); setMessage('');
      if (account.user.role === 'admin' || account.user.role === 'staff') { const roster = await apiGet<{ drivers: Driver[] }>('/api/team/drivers'); setDrivers(roster.drivers); }
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Shipment not found.'); }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  async function updateStatus(form: FormData) {
    if (!shipment) return; setBusy(true); setMessage('');
    try {
      const result = await apiPost<{ alerts: { requested: boolean; outcomes: Array<{ channel: string; state: string }> } }>(`/api/shipments/${encodeURIComponent(id)}/events`, { status: form.get('status'), city: form.get('city'), country: form.get('country'), internalNote: form.get('internalNote') });
      await load(); setMessage(alertMessage('Shipment status updated.', result.alerts));
    }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The status could not be updated.'); } finally { setBusy(false); }
  }
  async function assignDriver(form: FormData) {
    setBusy(true); setMessage('');
    try { await apiPost(`/api/shipments/${encodeURIComponent(id)}/assignment`, { driverId: form.get('driverId') }); await load(); setMessage('Driver assigned.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'The driver could not be assigned.'); } finally { setBusy(false); }
  }
  async function submitProof(form: FormData) {
    const file = form.get('proofImage');
    const recipientName = String(form.get('recipientName') || '');
    if (!(file instanceof File) || file.size === 0) { setMessage('Take or select a proof image.'); return; }
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024) { setMessage('Choose a JPEG or PNG image under 5 MB.'); return; }
    setBusy(true); setMessage('');
    try {
      const result = await apiUpload<{ alerts: { requested: boolean; outcomes: Array<{ channel: string; state: string }> } }>(`/api/shipments/${encodeURIComponent(id)}/proof-of-delivery`, file, recipientName);
      await load(); setMessage(alertMessage('Delivery proof saved and shipment marked delivered.', result.alerts));
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Proof of delivery could not be saved.'); }
    finally { setBusy(false); }
  }
  async function downloadProof() {
    try {
      const file = await apiDownload(`/api/shipments/${encodeURIComponent(id)}/proof-of-delivery`);
      const url = URL.createObjectURL(file); const link = document.createElement('a'); link.href = url; link.download = 'proof-of-delivery'; link.click(); URL.revokeObjectURL(url);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Proof of delivery could not be downloaded.'); }
  }
  const isStaff = user?.role === 'admin' || user?.role === 'staff';
  const allowed = shipment ? (nextStatuses[shipment.status] || []).filter((status) => isStaff || (user?.role === 'driver' && status !== 'Cancelled')) : [];
  return <main className="min-h-screen p-6 sm:p-10"><header className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/shipments" className="font-bold tracking-[.18em] text-[#173d31]">ZYRAVIQ</Link><Link href="/track" className="text-sm text-[#216747]">Public tracking</Link></header><section className="mx-auto mt-12 max-w-5xl">
    {message && <p role="status" className="mb-5 rounded-lg bg-white p-4 text-sm text-[#315744]">{message}</p>}
    {shipment && <><p className="text-sm font-semibold uppercase tracking-[.14em] text-[#537364]">Shipment details</p><h1 className="mt-3 text-3xl font-semibold">{shipment.trackingNumber}</h1><p className="mt-2 text-lg">{shipment.status}</p><div className="mt-8 grid gap-6 lg:grid-cols-2">
      {shipment.sender && <AddressCard title="Sender / pickup" address={shipment.sender} />}{shipment.recipient && <AddressCard title="Recipient / delivery" address={shipment.recipient} />}
      <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Parcel</h2><p className="mt-3">{shipment.parcel.description || 'Parcel'} · {shipment.parcel.weightKg} kg · {shipment.parcel.packageCount} package(s)</p></section>
      <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Tracking history</h2><ol className="mt-4 space-y-4">{shipment.history.map((event, index) => <li key={`${event.occurredAt}-${index}`} className="border-l-2 border-[#bad2c2] pl-4"><p className="font-medium">{event.status}</p><p className="mt-1 text-sm text-[#68756e]">{new Date(event.occurredAt).toLocaleString('en')}{event.city ? ` · ${event.city}${event.country ? `, ${event.country}` : ''}` : ''}</p></li>)}</ol></section>
      {shipment.proofOfDelivery && <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Proof of delivery</h2><p className="mt-2 text-sm text-[#68756e]">Received by {shipment.proofOfDelivery.recipientName} on {new Date(shipment.proofOfDelivery.capturedAt).toLocaleString('en')}</p><button onClick={() => void downloadProof()} className="mt-4 rounded-lg border border-[#d4ddd7] px-4 py-2 text-sm font-medium">Download proof image</button></section>}
      {isStaff && <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Assign a driver</h2><p className="mt-2 text-sm text-[#68756e]">Currently assigned to {drivers.find((driver) => driver.id === shipment.assignedDriverId)?.name || 'no driver'}.</p><form action={assignDriver} className="mt-4 flex gap-3"><select key={shipment.assignedDriverId || 'unassigned'} name="driverId" required defaultValue={shipment.assignedDriverId || ''} className="min-w-0 flex-1 rounded-lg border border-[#d4ddd7] bg-white px-3 py-2"><option value="" disabled>Select a driver</option>{drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}</select><button disabled={busy || !drivers.length} className="rounded-lg bg-[#216747] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">Assign</button></form>{shipment.assignmentHistory?.length ? <ol className="mt-4 space-y-2 text-sm text-[#68756e]">{shipment.assignmentHistory.map((entry, index) => <li key={`${entry.assignedAt}-${index}`}>Assigned to {drivers.find((driver) => driver.id === entry.driverId)?.name || 'a team driver'} on {new Date(entry.assignedAt).toLocaleString('en')}</li>)}</ol> : null}</section>}
      {allowed.length > 0 && <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Record an update</h2><p className="mt-1 text-sm text-[#68756e]">Choose the status that reflects an action taken by you.</p><form action={updateStatus} className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Status<select name="status" required className="mt-1 block w-full rounded-lg border border-[#d4ddd7] bg-white px-3 py-2">{allowed.map((status) => <option key={status}>{status}</option>)}</select></label><label className="text-sm">City<input name="city" maxLength={100} className="mt-1 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2" /></label><label className="text-sm">Country<input name="country" maxLength={100} className="mt-1 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2" /></label><label className="text-sm">Internal note<input name="internalNote" maxLength={500} className="mt-1 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2" /></label><button disabled={busy} className="rounded-lg bg-[#216747] px-4 py-2.5 font-semibold text-white disabled:opacity-50 sm:col-span-2">{busy ? 'Saving...' : 'Save status update'}</button></form></section>}
      {user?.role === 'driver' && shipment.status === 'Out for Delivery' && !shipment.proofOfDelivery && <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">Complete delivery</h2><p className="mt-2 text-sm leading-6 text-[#68756e]">Record the recipient and attach a delivery photo. Saving proof marks this shipment delivered.</p><form action={submitProof} className="mt-5 space-y-4"><label className="block text-sm font-medium">Received by<input name="recipientName" required maxLength={120} className="mt-2 block w-full rounded-lg border border-[#d4ddd7] px-3 py-2.5" /></label><label className="block text-sm font-medium">Delivery photo<input name="proofImage" type="file" accept="image/jpeg,image/png" capture="environment" required className="mt-2 block w-full rounded-lg border border-[#d4ddd7] bg-white px-3 py-2.5" /><span className="mt-1 block text-xs text-[#68756e]">JPEG or PNG, up to 5 MB.</span></label><button disabled={busy} className="w-full rounded-lg bg-[#216747] px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Saving delivery proof...' : 'Save proof and complete delivery'}</button></form></section>}
    </div></>}
  </section></main>;
}

function alertMessage(prefix: string, alerts: { requested: boolean; outcomes: Array<{ channel: string; state: string }> }) {
  if (!alerts.requested) return prefix;
  if (alerts.outcomes.some((outcome) => outcome.state === 'pending_configuration')) return `${prefix} Some alerts are pending provider configuration.`;
  if (alerts.outcomes.some((outcome) => outcome.state === 'failed')) return `${prefix} An alert could not be delivered.`;
  return `${prefix} Alerts were sent.`;
}

function AddressCard({ title, address }: { title: string; address: Address }) {
  return <section className="rounded-2xl border border-[#dce4de] bg-white p-6"><h2 className="font-semibold">{title}</h2><p className="mt-3 font-medium">{address.contactName}</p><p className="mt-1 text-sm leading-6 text-[#68756e]">{address.addressLine}<br />{address.city}, {address.country}<br />{address.phone}{address.email ? ` · ${address.email}` : ''}</p></section>;
}
